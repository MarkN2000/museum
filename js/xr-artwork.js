import * as THREE from 'three';

export function createPlacementRing() {
    const geometry = new THREE.RingGeometry(0.08, 0.10, 32);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({
        color: 0x00ff00, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false
    });
    const ring = new THREE.Mesh(geometry, material);
    ring.renderOrder = Infinity;
    ring.visible = false;
    ring.matrixAutoUpdate = false;
    return ring;
}

// Both Android viewers use the renderer's local-floor reference space.
export function trackArtwork(session, renderer, scene) {
    let anchor = null;
    let placement = 0;
    let mask = null;
    let outline = null;
    const canMask = renderer.capabilities.isWebGL2 || renderer.extensions.has('EXT_frag_depth');
    let useDepth = session.enabledFeatures?.includes('depth-sensing');
    if (useDepth === undefined) {
        // Older WebXR implementations can throw when depth sensing was not granted.
        try { useDepth = session.depthUsage === 'cpu-optimized'; } catch { useDepth = false; }
    }

    function clearAnchor() {
        placement++;
        anchor?.delete();
        anchor = null;
    }

    session.addEventListener('end', () => {
        clearAnchor();
        if (outline) {
            outline.removeFromParent();
            outline.material.dispose();
        }
        if (mask) {
            scene.remove(mask);
            mask.material.uniforms.depthMap.value?.dispose();
            mask.material.dispose();
            mask.geometry.dispose();
        }
    }, { once: true });

    return {
        async place(frame, artwork, onFloor) {
            clearAnchor();
            if (onFloor) {
                const floorY = artwork.position.y;
                const bounds = new THREE.Box3().setFromObject(artwork);
                artwork.position.y += floorY - bounds.min.y;
            }
            if (!frame.createAnchor || session.enabledFeatures?.includes('anchors') === false) return;
            const current = placement;
            try {
                const transform = new XRRigidTransform(artwork.position, artwork.quaternion);
                const created = await frame.createAnchor(transform, renderer.xr.getReferenceSpace());
                if (placement === current) anchor = created;
                else created.delete();
            } catch (error) {
                // The tap placement remains usable if tracking cannot start.
                console.warn('Could not anchor artwork:', error);
            }
        },

        update(frame, artwork) {
            const space = renderer.xr.getReferenceSpace();
            if (anchor && artwork && frame.trackedAnchors?.has(anchor)) {
                const pose = frame.getPose(anchor.anchorSpace, space);
                if (pose) {
                    artwork.position.copy(pose.transform.position);
                    artwork.quaternion.copy(pose.transform.orientation);
                }
            }

            if (!useDepth || !canMask) return;
            // A handheld Android AR session has one camera view.
            const views = artwork?.visible && frame.getViewerPose(space)?.views;
            const depth = views?.length === 1 && session.depthActive !== false && frame.getDepthInformation(views[0]);
            if (!depth) {
                if (mask) mask.visible = false;
                if (outline) outline.visible = false;
                return;
            }
            if (!mask) {
                mask = createDepthMask(renderer.capabilities.isWebGL2);
                scene.add(mask);
                const surface = artwork.getObjectByProperty('isMesh', true);
                if (surface?.geometry.attributes.uv) {
                    outline = createOccludedOutline(surface.geometry);
                    surface.add(outline);
                }
            }
            mask.visible = true;
            if (outline) outline.visible = true;
            const uniforms = mask.material.uniforms;
            let texture = uniforms.depthMap.value;
            const pixels = new Uint8Array(depth.data);
            if (!texture || texture.image.width !== depth.width || texture.image.height !== depth.height) {
                texture?.dispose();
                const format = renderer.capabilities.isWebGL2 ? THREE.RGFormat : THREE.LuminanceAlphaFormat;
                texture = new THREE.DataTexture(pixels, depth.width, depth.height, format);
                uniforms.depthMap.value = texture;
            } else {
                texture.image.data = pixels;
            }
            texture.needsUpdate = true;
            uniforms.uvTransform.value.fromArray(depth.normDepthBufferFromNormView.matrix);
            uniforms.toMeters.value = depth.rawValueToMeters;
        }
    };
}

function createOccludedOutline(geometry) {
    const material = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        depthFunc: THREE.GreaterDepth,
        depthWrite: false,
        extensions: { derivatives: true },
        vertexShader: `
            varying vec2 artworkUV;
            void main() {
                artworkUV = uv;
                gl_Position = projectionMatrix * (modelViewMatrix * vec4(position, 1.0));
            }`,
        fragmentShader: `
            varying vec2 artworkUV;
            void main() {
                vec2 edgePixels = min(artworkUV, 1.0 - artworkUV) / max(fwidth(artworkUV), vec2(0.000001));
                float edge = min(edgePixels.x, edgePixels.y);
                if (edge > 4.0) discard;
                gl_FragColor = vec4(vec3(edge < 1.5 ? 0.12 : 0.95), 1.0);
            }`
    });
    const outline = new THREE.Mesh(geometry, material);
    // Test against the real-world depth mask before the artwork writes its own depth.
    outline.renderOrder = -1;
    return outline;
}

function createDepthMask(webGL2) {
    const material = new THREE.ShaderMaterial({
        colorWrite: false,
        extensions: { fragDepth: true },
        uniforms: {
            depthMap: { value: null },
            uvTransform: { value: new THREE.Matrix4() },
            toMeters: { value: 0 }
        },
        vertexShader: `
            varying vec2 viewUV;
            varying vec2 clipZW;
            void main() {
                viewUV = vec2(uv.x, 1.0 - uv.y);
                clipZW = vec2(projectionMatrix[2][2], projectionMatrix[3][2]);
                gl_Position = vec4(position.xy, 0.0, 1.0);
            }`,
        fragmentShader: `
            uniform sampler2D depthMap;
            uniform mat4 uvTransform;
            uniform float toMeters;
            varying vec2 viewUV;
            varying vec2 clipZW;
            void main() {
                vec2 uv = (uvTransform * vec4(viewUV, 0.0, 1.0)).xy;
                if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) discard;
                vec2 bytes = texture2D(depthMap, uv).${webGL2 ? 'rg' : 'ra'};
                float meters = dot(bytes, vec2(255.0, 65280.0)) * toMeters;
                if (meters <= 0.0) discard;
                // Ignore surfaces within 20 cm of the painting in camera depth.
                gl_FragDepthEXT = 0.5 * (-clipZW.x + clipZW.y / (meters + 0.20)) + 0.5;
                gl_FragColor = vec4(0.0);
            }`
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -Infinity;
    return mesh;
}
