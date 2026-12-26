# Cloud session test, 2026-12-26

Started from `main` at `25ab0ad`.

| Check | Worked? | Detail |
| --- | --- | --- |
| Read | Yes | `README.md` and `.gitignore` read from `main` |
| Push | Yes, on the third try | The first two pushes were refused with HTTP 403 (Claude did not have GitHub access to this repository); a later, unchanged push succeeded |
| Machine | Info | 4 CPU cores, 15 GiB memory, 61 GB free disk, no GPU; Node 22.24.0, npm 10.9.9, Python 3.13.18 |
| Browser screenshot with 3D | Yes | Three.js 0.188.0 in preinstalled Chromium 159, 1280x720; lit scene and shadows confirmed by eye |
| WebGL renderer | Software | `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)` |
| Frame rate | 19.8 fps | 100 frames in 5.05 s, 5 boxes, one 2048x2048 shadow map, antialiasing on |
| Blender install | Yes | `bpy` 5.3.1 from PyPI, about 1 GB on disk, no display needed |
| Blender model export | Yes | Bevelled box, `.glb`, 22,136 bytes, valid glTF 2.0 header; Draco and MeshOptimizer compression not available in this package |
| Blender render | Yes | Cycles on CPU, 640x360, 16 samples, 1.09 s |
| blender.org downloads | Blocked | `www.blender.org` and `download.blender.org` refused by the network settings; not needed, PyPI worked |
