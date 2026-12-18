"""Deterministic local glTF 2.0 (.glb) portrait-faithful asset generator for C-Suite 3D Boardroom (#14, #15)."""
import hashlib
import json
import math
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "presentation" / "models"
BOARDROOM_JSON = ROOT / "presentation" / "boardroom.json"


def git_blob_sha1(data: bytes) -> str:
    return hashlib.sha1(f"blob {len(data)}\0".encode("utf-8") + data).hexdigest()


def normalize3(v):
    x, y, z = v
    length = math.sqrt(x * x + y * y + z * z)
    if length < 1e-8:
        return (0.0, 1.0, 0.0)
    return (x / length, y / length, z / length)


def clamp(v, lo, hi):
    return lo if v < lo else hi if v > hi else v


class MeshBuilder:
    def __init__(self):
        self.positions = []
        self.normals = []
        self.uvs = []
        self.indices = []

    def add_box(self, cx, cy, cz, sx, sy, sz):
        hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
        faces = [
            ((1, 0, 0), [(hx, -hy, hz), (hx, -hy, -hz), (hx, hy, -hz), (hx, hy, hz)]),
            ((-1, 0, 0), [(-hx, -hy, -hz), (-hx, -hy, hz), (-hx, hy, hz), (-hx, hy, -hz)]),
            ((0, 1, 0), [(-hx, hy, hz), (hx, hy, hz), (hx, hy, -hz), (-hx, hy, -hz)]),
            ((0, -1, 0), [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, -hy, hz), (-hx, -hy, hz)]),
            ((0, 0, 1), [(-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)]),
            ((0, 0, -1), [(hx, -hy, -hz), (-hx, -hy, -hz), (-hx, hy, -hz), (hx, hy, -hz)]),
        ]
        face_uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
        for n, verts in faces:
            base = len(self.positions) // 3
            for k, (vx, vy, vz) in enumerate(verts):
                self.positions.extend((cx + vx, cy + vy, cz + vz))
                self.normals.extend(n)
                self.uvs.extend(face_uvs[k])
            self.indices.extend((base, base + 1, base + 2, base, base + 2, base + 3))

    def add_prism_oval(self, cx, cy, cz, rx, height, rz, segments=32):
        hy = height * 0.5
        top_center = len(self.positions) // 3
        self.positions.extend((cx, cy + hy, cz))
        self.normals.extend((0.0, 1.0, 0.0))
        self.uvs.extend((0.5, 0.5))
        for i in range(segments + 1):
            a = 2.0 * math.pi * i / segments
            x = cx + math.cos(a) * rx
            z = cz + math.sin(a) * rz
            self.positions.extend((x, cy + hy, z))
            self.normals.extend((0.0, 1.0, 0.0))
            self.uvs.extend((0.5 + 0.5 * math.cos(a), 0.5 + 0.5 * math.sin(a)))
        for i in range(segments):
            self.indices.extend((top_center, top_center + 1 + i + 1, top_center + 1 + i))

        bot_center = len(self.positions) // 3
        self.positions.extend((cx, cy - hy, cz))
        self.normals.extend((0.0, -1.0, 0.0))
        self.uvs.extend((0.5, 0.5))
        for i in range(segments + 1):
            a = 2.0 * math.pi * i / segments
            x = cx + math.cos(a) * rx
            z = cz + math.sin(a) * rz
            self.positions.extend((x, cy - hy, z))
            self.normals.extend((0.0, -1.0, 0.0))
            self.uvs.extend((0.5 + 0.5 * math.cos(a), 0.5 + 0.5 * math.sin(a)))
        for i in range(segments):
            self.indices.extend((bot_center, bot_center + 1 + i, bot_center + 1 + i + 1))

        side_base = len(self.positions) // 3
        for i in range(segments + 1):
            a = 2.0 * math.pi * i / segments
            ca, sa = math.cos(a), math.sin(a)
            x, z = cx + ca * rx, cz + sa * rz
            nx, _, nz = normalize3((ca / max(rx, 1e-4), 0.0, sa / max(rz, 1e-4)))
            u = i / segments
            self.positions.extend((x, cy - hy, z, x, cy + hy, z))
            self.normals.extend((nx, 0.0, nz, nx, 0.0, nz))
            self.uvs.extend((u, 0.0, u, 1.0))
        for i in range(segments):
            b = side_base + i * 2
            self.indices.extend((b, b + 1, b + 3, b, b + 3, b + 2))

    def add_sphere(self, cx, cy, cz, rx, ry, rz, lat=12, lon=18):
        base = len(self.positions) // 3
        for i in range(lat + 1):
            theta = math.pi * i / lat
            st, ct = math.sin(theta), math.cos(theta)
            for j in range(lon + 1):
                phi = 2.0 * math.pi * j / lon
                sp, cp = math.sin(phi), math.cos(phi)
                ux, uy, uz = cp * st, ct, sp * st
                nx, ny, nz = normalize3((ux / max(rx, 1e-4), uy / max(ry, 1e-4), uz / max(rz, 1e-4)))
                self.positions.extend((cx + ux * rx, cy + uy * ry, cz + uz * rz))
                self.normals.extend((nx, ny, nz))
                self.uvs.extend((j / lon, i / lat))
        stride = lon + 1
        for i in range(lat):
            for j in range(lon):
                a = base + i * stride + j
                b = a + stride
                self.indices.extend((a, a + 1, b, a + 1, b + 1, b))

    def add_cylinder(self, cx, cy, cz, radius, height, segments=16):
        self.add_prism_oval(cx, cy, cz, radius, height, radius, segments=segments)

    def add_sculpted_head(self, cx, cy, cz, rx, ry, rz, face_uv_box, lat=20, lon=28):
        """Sculpt an organic 3D cranium + jaw + nose bridge + brow + calibrated frontal portrait UVs."""
        uc, vc, ur, vr = face_uv_box
        base = len(self.positions) // 3
        for i in range(lat + 1):
            theta = math.pi * i / lat
            st, ct = math.sin(theta), math.cos(theta)
            for j in range(lon + 1):
                phi = 2.0 * math.pi * j / lon
                sp, cp = math.sin(phi), math.cos(phi)
                # Local unit direction where +Z is front of face (phi = pi/2 -> sp=1, cp=0)
                ux, uy, uz = cp * st, ct, sp * st

                # Jaw taper below cheek level
                jaw_taper = 1.0 - 0.16 * max(0.0, -uy)
                # Subtle cheek fullness and brow/nose relief on front
                front = max(0.0, uz)
                nose_bump = 0.0
                if front > 0.45:
                    nose_dx = abs(ux)
                    nose_dy = uy + 0.02
                    if nose_dx < 0.22 and -0.24 < nose_dy < 0.22:
                        nose_bump = 0.11 * (1.0 - nose_dx / 0.22) * math.cos(nose_dy * math.pi / 0.46)
                brow_bump = 0.035 * front * math.exp(-((uy - 0.25) / 0.14) ** 2) * math.exp(-(ux / 0.55) ** 2)
                chin_bump = 0.03 * front * math.exp(-((uy + 0.68) / 0.18) ** 2) * math.exp(-(ux / 0.35) ** 2)

                px = cx + ux * rx * jaw_taper
                py = cy + uy * ry
                pz = cz + uz * rz + (nose_bump + brow_bump + chin_bump) * rz

                nx, ny, nz = normalize3((ux * jaw_taper / rx, uy / ry, (uz + nose_bump * 0.8 + brow_bump * 0.5) / rz))
                self.positions.extend((px, py, pz))
                self.normals.extend((nx, ny, nz))

                # Calibrated frontal portrait UV projection (top of image is v=0)
                u = clamp(uc + ux * ur, 0.02, 0.98)
                v = clamp(vc - uy * vr, 0.02, 0.98)
                self.uvs.extend((u, v))

        stride = lon + 1
        for i in range(lat):
            for j in range(lon):
                a = base + i * stride + j
                b = a + stride
                self.indices.extend((a, a + 1, b, a + 1, b + 1, b))

        # Sculpted ears (mapped to neutral skin border UV so they never pick up background)
        for sx in (-1.0, 1.0):
            ear_base = len(self.positions) // 3
            self.add_sphere(cx + sx * (rx * 0.98), cy - 0.01, cz - 0.01, 0.016, 0.032, 0.022, lat=6, lon=8)
            for k in range(ear_base * 2, len(self.uvs), 2):
                self.uvs[k] = uc
                self.uvs[k + 1] = vc


def pack_glb(nodes_spec, materials_spec, meshes_spec):
    """Pack nodes, PBR materials, and meshes into a valid 4-byte-aligned GLB v2 binary."""
    bin_buf = bytearray()
    buffer_views = []
    accessors = []
    gltf_meshes = []

    def append_bytes(raw: bytes, target: int) -> int:
        while len(bin_buf) % 4 != 0:
            bin_buf.append(0)
        offset = len(bin_buf)
        bin_buf.extend(raw)
        bv_idx = len(buffer_views)
        buffer_views.append(
            {
                "buffer": 0,
                "byteOffset": offset,
                "byteLength": len(raw),
                "target": target,
            }
        )
        return bv_idx

    for mesh in meshes_spec:
        builder: MeshBuilder = mesh["builder"]
        pos = builder.positions
        norm = builder.normals
        uv = builder.uvs
        idx = builder.indices
        vcount = len(pos) // 3
        icount = len(idx)

        xs = pos[0::3]
        ys = pos[1::3]
        zs = pos[2::3]
        pos_min = [min(xs), min(ys), min(zs)]
        pos_max = [max(xs), max(ys), max(zs)]

        pos_raw = struct.pack(f"<{len(pos)}f", *pos)
        norm_raw = struct.pack(f"<{len(norm)}f", *norm)
        uv_raw = struct.pack(f"<{len(uv)}f", *uv)
        idx_raw = struct.pack(f"<{len(idx)}I", *idx)

        pos_bv = append_bytes(pos_raw, 34962)
        norm_bv = append_bytes(norm_raw, 34962)
        uv_bv = append_bytes(uv_raw, 34962)
        idx_bv = append_bytes(idx_raw, 34963)

        pos_acc = len(accessors)
        accessors.append(
            {
                "bufferView": pos_bv,
                "componentType": 5126,
                "count": vcount,
                "type": "VEC3",
                "min": pos_min,
                "max": pos_max,
            }
        )
        norm_acc = len(accessors)
        accessors.append(
            {
                "bufferView": norm_bv,
                "componentType": 5126,
                "count": vcount,
                "type": "VEC3",
            }
        )
        uv_acc = len(accessors)
        accessors.append(
            {
                "bufferView": uv_bv,
                "componentType": 5126,
                "count": vcount,
                "type": "VEC2",
            }
        )
        idx_acc = len(accessors)
        accessors.append(
            {
                "bufferView": idx_bv,
                "componentType": 5125,
                "count": icount,
                "type": "SCALAR",
            }
        )
        gltf_meshes.append(
            {
                "name": mesh["name"],
                "primitives": [
                    {
                        "attributes": {
                            "POSITION": pos_acc,
                            "NORMAL": norm_acc,
                            "TEXCOORD_0": uv_acc,
                        },
                        "indices": idx_acc,
                        "material": mesh["material"],
                    }
                ],
            }
        )

    images, textures = [], []
    for mat in materials_spec:
        if "image" in mat:
            raw, mime = mat["image"]
            while len(bin_buf) % 4 != 0:
                bin_buf.append(0)
            buffer_views.append({"buffer": 0, "byteOffset": len(bin_buf), "byteLength": len(raw)})
            bin_buf.extend(raw)
            images.append({"bufferView": len(buffer_views) - 1, "mimeType": mime})
            textures.append({"sampler": 0, "source": len(images) - 1})
            mat["_texture"] = len(textures) - 1

    while len(bin_buf) % 4 != 0:
        bin_buf.append(0)

    gltf_materials = []
    for mat in materials_spec:
        m = {
            "name": mat["name"],
            "pbrMetallicRoughness": {
                "baseColorFactor": mat["baseColor"],
                "metallicFactor": mat.get("metallic", 0.05),
                "roughnessFactor": mat.get("roughness", 0.65),
            },
        }
        if "emissive" in mat:
            m["emissiveFactor"] = mat["emissive"]
        if "_texture" in mat:
            m["pbrMetallicRoughness"]["baseColorTexture"] = {"index": mat.pop("_texture")}
        gltf_materials.append(m)

    gltf = {
        "asset": {
            "version": "2.0",
            "generator": "C-Suite Boardroom Portrait-Faithful glTF Builder v2.0",
        },
        "scene": 0,
        "scenes": [{"name": "BoardroomScene", "nodes": [0]}],
        "nodes": nodes_spec,
        "meshes": gltf_meshes,
        "materials": gltf_materials,
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(bin_buf)}],
    }
    if images:
        gltf.update(images=images, textures=textures,
                    samplers=[{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}])

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_buf)
    header = struct.pack("<3I", 0x46546C67, 2, total_len)
    json_chunk = struct.pack("<2I", len(json_bytes), 0x4E4F534A) + json_bytes
    bin_chunk = struct.pack("<2I", len(bin_buf), 0x004E4942) + bytes(bin_buf)
    glb_bytes = header + json_chunk + bin_chunk
    tri_count = sum(len(m["builder"].indices) // 3 for m in meshes_spec)
    return glb_bytes, tri_count, len(gltf_materials), [n["name"] for n in nodes_spec]


def build_environment_glb():
    materials = [
        {"name": "SlateFloor", "baseColor": [0.11, 0.13, 0.17, 1.0], "metallic": 0.05, "roughness": 0.78},
        {"name": "AcousticWall", "baseColor": [0.16, 0.18, 0.22, 1.0], "metallic": 0.04, "roughness": 0.85},
        {"name": "WalnutWood", "baseColor": [0.27, 0.16, 0.10, 1.0], "metallic": 0.06, "roughness": 0.42},
        {"name": "BrushedBrass", "baseColor": [0.76, 0.60, 0.30, 1.0], "metallic": 0.85, "roughness": 0.28},
        {"name": "DarkSteel", "baseColor": [0.14, 0.15, 0.18, 1.0], "metallic": 0.75, "roughness": 0.36},
        {"name": "DisplayScreen", "baseColor": [0.09, 0.15, 0.24, 1.0], "metallic": 0.10, "roughness": 0.25, "emissive": [0.05, 0.10, 0.18]},
        {"name": "CeilingWarm", "baseColor": [0.95, 0.90, 0.80, 1.0], "metallic": 0.0, "roughness": 0.3, "emissive": [0.32, 0.29, 0.24]},
    ]

    floor = MeshBuilder()
    floor.add_box(0.0, -0.05, -0.2, 11.4, 0.10, 8.8)

    arch = MeshBuilder()
    arch.add_box(0.0, 1.75, -3.95, 11.0, 3.6, 0.18)
    for x in (-4.8, -2.4, 2.4, 4.8):
        arch.add_box(x, 1.75, -3.82, 0.18, 3.6, 0.14)
    arch.add_box(-5.4, 1.75, -0.2, 0.18, 3.6, 8.6)
    arch.add_box(5.4, 1.75, -0.2, 0.18, 3.6, 8.6)

    table = MeshBuilder()
    table.add_prism_oval(0.0, 0.74, -0.25, 2.85, 0.07, 1.45, segments=40)
    table_inlay = MeshBuilder()
    table_inlay.add_prism_oval(0.0, 0.778, -0.25, 2.35, 0.012, 1.05, segments=40)
    pedestals = MeshBuilder()
    pedestals.add_cylinder(-1.35, 0.35, -0.25, 0.28, 0.70, segments=20)
    pedestals.add_cylinder(1.35, 0.35, -0.25, 0.28, 0.70, segments=20)
    pedestals.add_box(0.0, 0.04, -0.25, 3.3, 0.06, 0.42)

    disp_frame = MeshBuilder()
    disp_frame.add_box(0.0, 2.05, -3.80, 4.05, 1.70, 0.08)
    disp_screen = MeshBuilder()
    disp_screen.add_box(0.0, 2.05, -3.74, 3.85, 1.50, 0.03)

    cove = MeshBuilder()
    cove.add_box(0.0, 3.45, -0.25, 4.2, 0.06, 1.8)

    meshes = [
        {"name": "BoardroomFloorMesh", "builder": floor, "material": 0},
        {"name": "BoardroomArchitectureMesh", "builder": arch, "material": 1},
        {"name": "ConferenceTableMesh", "builder": table, "material": 2},
        {"name": "TableBrassInlayMesh", "builder": table_inlay, "material": 3},
        {"name": "TablePedestalMesh", "builder": pedestals, "material": 4},
        {"name": "PresentationFrameMesh", "builder": disp_frame, "material": 4},
        {"name": "PresentationScreenMesh", "builder": disp_screen, "material": 5},
        {"name": "CeilingCoveMesh", "builder": cove, "material": 6},
    ]

    nodes = [
        {"name": "BoardroomRoot", "children": [1, 2, 3, 4, 5, 6, 7, 8]},
        {"name": "BoardroomFloor", "mesh": 0},
        {"name": "BoardroomArchitecture", "mesh": 1},
        {"name": "ConferenceTable", "mesh": 2},
        {"name": "TableBrassInlay", "mesh": 3},
        {"name": "TablePedestal", "mesh": 4},
        {"name": "PresentationDisplay", "mesh": 5},
        {"name": "PresentationScreen", "mesh": 6},
        {"name": "CeilingCove", "mesh": 7},
    ]
    return pack_glb(nodes, materials, meshes)


# Calibrated directly against the 9 canonical 1254x1254 portraits in public/portraits/
EXECUTIVE_PROFILES = {
    "alex": {
        "suit": [0.22, 0.24, 0.27, 1.0],
        "shirt": [0.95, 0.96, 0.97, 1.0],
        "skin": [0.68, 0.50, 0.39, 1.0],
        "hair": [0.28, 0.29, 0.31, 1.0],
        "hairStyle": "alex_curly_saltpepper",
        "glasses": False,
        "earrings": None,
        "beard": False,
        "accent": [0.22, 0.62, 0.88, 1.0],
        "shoulder": 0.45,
        "faceUvBox": [0.535, 0.365, 0.215, 0.235],
    },
    "marcus": {
        "suit": [0.11, 0.14, 0.24, 1.0],
        "shirt": [0.67, 0.77, 0.88, 1.0],
        "skin": [0.43, 0.28, 0.20, 1.0],
        "hair": [0.09, 0.08, 0.08, 1.0],
        "hairStyle": "marcus_fade",
        "glasses": False,
        "earrings": None,
        "beard": True,
        "accent": [0.84, 0.55, 0.24, 1.0],
        "shoulder": 0.47,
        "faceUvBox": [0.495, 0.345, 0.210, 0.235],
    },
    "priya": {
        "suit": [0.14, 0.26, 0.20, 1.0],
        "shirt": [0.16, 0.29, 0.22, 1.0],
        "skin": [0.63, 0.45, 0.33, 1.0],
        "hair": [0.08, 0.07, 0.07, 1.0],
        "hairStyle": "priya_layered_shoulder",
        "glasses": False,
        "earrings": "gold_hoop",
        "beard": False,
        "accent": [0.86, 0.42, 0.56, 1.0],
        "shoulder": 0.39,
        "faceUvBox": [0.515, 0.365, 0.205, 0.230],
    },
    "elena": {
        "suit": [0.34, 0.12, 0.16, 1.0],
        "shirt": [0.36, 0.13, 0.17, 1.0],
        "skin": [0.76, 0.59, 0.48, 1.0],
        "hair": [0.16, 0.11, 0.09, 1.0],
        "hairStyle": "elena_wavy_bob",
        "glasses": False,
        "earrings": "gold_hoop",
        "beard": False,
        "accent": [0.24, 0.72, 0.68, 1.0],
        "shoulder": 0.39,
        "faceUvBox": [0.520, 0.360, 0.205, 0.230],
    },
    "nadia": {
        "suit": [0.12, 0.16, 0.27, 1.0],
        "shirt": [0.93, 0.89, 0.83, 1.0],
        "skin": [0.80, 0.65, 0.54, 1.0],
        "hair": [0.07, 0.07, 0.09, 1.0],
        "hairStyle": "nadia_sleek_shoulder",
        "glasses": False,
        "earrings": "pearl_stud",
        "beard": False,
        "accent": [0.48, 0.56, 0.92, 1.0],
        "shoulder": 0.38,
        "faceUvBox": [0.540, 0.375, 0.210, 0.235],
    },
    "adrian": {
        "suit": [0.26, 0.28, 0.31, 1.0],
        "shirt": [0.11, 0.15, 0.27, 1.0],
        "skin": [0.73, 0.56, 0.46, 1.0],
        "hair": [0.25, 0.21, 0.18, 1.0],
        "hairStyle": "adrian_wavy_gray_temples",
        "glasses": True,
        "earrings": None,
        "beard": False,
        "accent": [0.34, 0.74, 0.86, 1.0],
        "shoulder": 0.43,
        "faceUvBox": [0.445, 0.365, 0.215, 0.240],
    },
    "morgan": {
        "suit": [0.22, 0.23, 0.25, 1.0],
        "shirt": [0.10, 0.10, 0.11, 1.0],
        "skin": [0.53, 0.35, 0.24, 1.0],
        "hair": [0.09, 0.08, 0.08, 1.0],
        "hairStyle": "morgan_natural_curls",
        "glasses": False,
        "earrings": "silver_hoop",
        "beard": False,
        "accent": [0.76, 0.64, 0.36, 1.0],
        "shoulder": 0.40,
        "faceUvBox": [0.545, 0.375, 0.210, 0.235],
    },
    "daniel": {
        "suit": [0.12, 0.16, 0.26, 1.0],
        "shirt": [0.64, 0.74, 0.86, 1.0],
        "skin": [0.70, 0.53, 0.42, 1.0],
        "hair": [0.22, 0.22, 0.24, 1.0],
        "hairStyle": "daniel_wavy_saltpepper",
        "glasses": False,
        "earrings": None,
        "beard": False,
        "accent": [0.38, 0.68, 0.54, 1.0],
        "shoulder": 0.44,
        "faceUvBox": [0.525, 0.365, 0.215, 0.235],
    },
    "samira": {
        "suit": [0.26, 0.27, 0.29, 1.0],
        "shirt": [0.20, 0.37, 0.37, 1.0],
        "skin": [0.64, 0.46, 0.34, 1.0],
        "hair": [0.09, 0.07, 0.07, 1.0],
        "hairStyle": "samira_low_ponytail",
        "glasses": False,
        "earrings": "gold_hoop",
        "beard": False,
        "accent": [0.78, 0.48, 0.84, 1.0],
        "shoulder": 0.39,
        "faceUvBox": [0.515, 0.355, 0.205, 0.230],
    },
}


def build_executive_glb(officer_id: str):
    p = EXECUTIVE_PROFILES[officer_id]
    bust = read_bust(officer_id)
    if bust:
        return build_bust_executive_glb(officer_id, p, bust)
    materials = [
        {"name": f"ChairLeather_{officer_id}", "baseColor": [0.10, 0.11, 0.13, 1.0], "metallic": 0.10, "roughness": 0.52},
        {"name": f"ChairFrame_{officer_id}", "baseColor": [0.22, 0.23, 0.26, 1.0], "metallic": 0.78, "roughness": 0.32},
        {"name": f"Suit_{officer_id}", "baseColor": p["suit"], "metallic": 0.04, "roughness": 0.74},
        {"name": f"Shirt_{officer_id}", "baseColor": p["shirt"], "metallic": 0.02, "roughness": 0.65},
        {"name": f"Skin_{officer_id}", "baseColor": p["skin"], "metallic": 0.01, "roughness": 0.56},
        {"name": f"Hair_{officer_id}", "baseColor": p["hair"], "metallic": 0.03, "roughness": 0.68},
        {"name": f"Accent_{officer_id}", "baseColor": p["accent"], "metallic": 0.35, "roughness": 0.35, "emissive": [c * 0.18 for c in p["accent"][:3]]},
    ]

    chair = MeshBuilder()
    chair.add_box(0.0, 0.45, -0.02, 0.52, 0.07, 0.48)
    chair.add_box(0.0, 0.84, -0.23, 0.48, 0.74, 0.08)
    chair.add_box(-0.26, 0.62, 0.02, 0.05, 0.04, 0.36)
    chair.add_box(0.26, 0.62, 0.02, 0.05, 0.04, 0.36)
    chair.add_cylinder(0.0, 0.22, -0.02, 0.04, 0.40, segments=12)
    chair.add_cylinder(0.0, 0.03, -0.02, 0.26, 0.04, segments=16)

    sw = p["shoulder"]
    torso = MeshBuilder()
    torso.add_box(0.0, 0.76, -0.02, sw, 0.54, 0.24)
    torso.add_box(-sw * 0.46, 0.78, 0.02, 0.11, 0.42, 0.16)
    torso.add_box(sw * 0.46, 0.78, 0.02, 0.11, 0.42, 0.16)
    torso.add_box(-sw * 0.36, 0.62, 0.22, 0.10, 0.09, 0.28)
    torso.add_box(sw * 0.36, 0.62, 0.22, 0.10, 0.09, 0.28)
    # Tailored jacket lapels
    torso.add_box(-0.07, 0.90, 0.10, 0.05, 0.24, 0.03)
    torso.add_box(0.07, 0.90, 0.10, 0.05, 0.24, 0.03)

    shirt = MeshBuilder()
    shirt.add_box(0.0, 0.88, 0.08, 0.15, 0.28, 0.06)

    neck = MeshBuilder()
    neck.add_cylinder(0.0, 1.07, 0.01, 0.055, 0.11, segments=14)

    head = MeshBuilder()
    head.add_sculpted_head(0.0, 1.21, 0.02, 0.106, 0.128, 0.114, p["faceUvBox"], lat=20, lon=28)

    hair = MeshBuilder()
    style = p["hairStyle"]
    if style == "marcus_fade":
        hair.add_sphere(0.0, 1.258, -0.005, 0.106, 0.090, 0.111, lat=12, lon=18)
    elif style == "alex_curly_saltpepper":
        hair.add_sphere(0.0, 1.258, -0.008, 0.112, 0.102, 0.117, lat=12, lon=18)
        hair.add_sphere(0.0, 1.298, 0.002, 0.098, 0.052, 0.102, lat=10, lon=16)
    elif style == "priya_layered_shoulder":
        hair.add_sphere(0.0, 1.255, -0.018, 0.117, 0.110, 0.122, lat=12, lon=18)
        hair.add_sphere(-0.092, 1.13, -0.032, 0.038, 0.135, 0.072, lat=10, lon=14)
        hair.add_sphere(0.092, 1.13, -0.032, 0.038, 0.135, 0.072, lat=10, lon=14)
        hair.add_sphere(0.0, 1.12, -0.088, 0.105, 0.145, 0.052, lat=10, lon=14)
    elif style == "elena_wavy_bob":
        hair.add_sphere(0.0, 1.258, -0.015, 0.119, 0.112, 0.122, lat=12, lon=18)
        hair.add_sphere(-0.096, 1.175, -0.025, 0.036, 0.092, 0.072, lat=10, lon=14)
        hair.add_sphere(0.096, 1.175, -0.025, 0.036, 0.092, 0.072, lat=10, lon=14)
        hair.add_sphere(0.0, 1.155, -0.088, 0.106, 0.105, 0.050, lat=10, lon=14)
    elif style == "nadia_sleek_shoulder":
        hair.add_sphere(0.0, 1.255, -0.016, 0.115, 0.108, 0.119, lat=12, lon=18)
        hair.add_sphere(-0.088, 1.12, -0.025, 0.032, 0.140, 0.068, lat=10, lon=14)
        hair.add_sphere(0.088, 1.12, -0.025, 0.032, 0.140, 0.068, lat=10, lon=14)
        hair.add_sphere(0.0, 1.11, -0.085, 0.098, 0.145, 0.048, lat=10, lon=14)
    elif style == "adrian_wavy_gray_temples":
        hair.add_sphere(0.0, 1.260, -0.008, 0.111, 0.100, 0.116, lat=12, lon=18)
        hair.add_sphere(0.010, 1.298, 0.005, 0.096, 0.048, 0.100, lat=10, lon=16)
    elif style == "morgan_natural_curls":
        hair.add_sphere(0.0, 1.268, -0.012, 0.125, 0.114, 0.125, lat=12, lon=18)
        hair.add_sphere(0.0, 1.312, -0.005, 0.108, 0.064, 0.108, lat=10, lon=16)
    elif style == "daniel_wavy_saltpepper":
        hair.add_sphere(0.0, 1.258, -0.008, 0.110, 0.098, 0.115, lat=12, lon=18)
        hair.add_sphere(-0.008, 1.295, 0.005, 0.094, 0.044, 0.098, lat=10, lon=16)
    else:  # samira_low_ponytail
        hair.add_sphere(0.0, 1.255, -0.012, 0.113, 0.106, 0.117, lat=12, lon=18)
        hair.add_sphere(0.0, 1.14, -0.128, 0.056, 0.115, 0.052, lat=10, lon=14)
        hair.add_sphere(0.0, 1.01, -0.135, 0.046, 0.095, 0.044, lat=10, lon=14)

    if p["glasses"]:
        # Thin open rectangular dark-metal frames so eyes remain clearly visible
        for sx in (-0.042, 0.042):
            chair.add_box(sx, 1.236, 0.134, 0.052, 0.005, 0.006)
            chair.add_box(sx, 1.202, 0.134, 0.052, 0.005, 0.006)
            chair.add_box(sx - 0.024, 1.219, 0.134, 0.005, 0.038, 0.006)
            chair.add_box(sx + 0.024, 1.219, 0.134, 0.005, 0.038, 0.006)
        chair.add_box(0.0, 1.226, 0.134, 0.032, 0.005, 0.006)

    nameplate = MeshBuilder()
    nameplate.add_box(0.0, 0.805, 0.44, 0.28, 0.05, 0.06)
    if p["earrings"]:
        for sx in (-1.0, 1.0):
            nameplate.add_sphere(sx * 0.108, 1.175, 0.005, 0.010, 0.014, 0.010, lat=6, lon=8)

    beacon = MeshBuilder()
    beacon.add_cylinder(0.0, 0.788, 0.54, 0.055, 0.018, segments=16)

    meshes = [
        {"name": f"ExecutiveChairMesh_{officer_id}", "builder": chair, "material": 0},
        {"name": f"TorsoMesh_{officer_id}", "builder": torso, "material": 2},
        {"name": f"ShirtMesh_{officer_id}", "builder": shirt, "material": 3},
        {"name": f"NeckMesh_{officer_id}", "builder": neck, "material": 4},
        {"name": f"HeadMesh_{officer_id}", "builder": head, "material": 4},
        {"name": f"HairMesh_{officer_id}", "builder": hair, "material": 5},
        {"name": f"NameplateMesh_{officer_id}", "builder": nameplate, "material": 1},
        {"name": f"SpeakerBeaconMesh_{officer_id}", "builder": beacon, "material": 6},
    ]

    nodes = [
        {"name": f"SeatRoot_{officer_id}", "children": [1, 2, 3, 4, 5, 6, 7, 8]},
        {"name": f"ExecutiveChair_{officer_id}", "mesh": 0},
        {"name": f"Torso_{officer_id}", "mesh": 1},
        {"name": f"Shirt_{officer_id}", "mesh": 2},
        {"name": f"Neck_{officer_id}", "mesh": 3},
        {"name": f"Head_{officer_id}", "mesh": 4},
        {"name": f"Hair_{officer_id}", "mesh": 5},
        {"name": f"Nameplate_{officer_id}", "mesh": 6},
        {"name": f"SpeakerBeacon_{officer_id}", "mesh": 7},
    ]
    return pack_glb(nodes, materials, meshes)


BUST_DIR = ROOT / "presentation" / "sources" / "busts"
BUST_TOP_Y = 1.36      # top of the head, seat space (metres)
BUST_HEIGHT = 0.60     # generated bust spans head top to mid-chest


def read_bust(officer_id: str):
    """Load a portrait-generated bust (Blender glTF export) and its sidecar, if present."""
    path = BUST_DIR / f"{officer_id}.glb"
    if not path.exists():
        return None
    data = path.read_bytes()
    json_len = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20:20 + json_len])
    bin_off = 20 + json_len + 8
    def accessor(i):
        acc = gltf["accessors"][i]
        bv = gltf["bufferViews"][acc["bufferView"]]
        start = bin_off + bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
        n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[acc["type"]] * acc["count"]
        fmt = {5126: "f", 5125: "I", 5123: "H"}[acc["componentType"]]
        return list(struct.unpack_from(f"<{n}{fmt}", data, start))
    prim = gltf["meshes"][0]["primitives"][0]
    mat = gltf["materials"][prim["material"]]
    img = gltf["images"][gltf["textures"][mat["pbrMetallicRoughness"]["baseColorTexture"]["index"]]["source"]]
    ibv = gltf["bufferViews"][img["bufferView"]]
    image = data[bin_off + ibv.get("byteOffset", 0): bin_off + ibv.get("byteOffset", 0) + ibv["byteLength"]]
    meta = json.loads((BUST_DIR / f"{officer_id}.json").read_text(encoding="utf-8"))
    pos = accessor(prim["attributes"]["POSITION"])
    ys = pos[1::3]
    top, bottom = max(ys), min(ys)
    scale = BUST_HEIGHT / (top - bottom)
    b = MeshBuilder()
    for i in range(0, len(pos), 3):
        b.positions.extend((pos[i] * scale, BUST_TOP_Y + (pos[i + 1] - top) * scale, pos[i + 2] * scale + 0.02))
    b.normals.extend(accessor(prim["attributes"]["NORMAL"]))
    b.uvs.extend(accessor(prim["attributes"]["TEXCOORD_0"]))
    b.indices.extend(accessor(prim["indices"]))
    return {"builder": b, "image": (image, img["mimeType"]), "meta": meta, "scale": scale,
            "bottomY": BUST_TOP_Y - BUST_HEIGHT}


def build_chair(p, officer_id):
    chair = MeshBuilder()
    chair.add_box(0.0, 0.45, -0.02, 0.52, 0.07, 0.48)
    chair.add_box(0.0, 0.84, -0.23, 0.48, 0.74, 0.08)
    chair.add_box(-0.26, 0.62, 0.02, 0.05, 0.04, 0.36)
    chair.add_box(0.26, 0.62, 0.02, 0.05, 0.04, 0.36)
    chair.add_cylinder(0.0, 0.22, -0.02, 0.04, 0.40, segments=12)
    chair.add_cylinder(0.0, 0.03, -0.02, 0.26, 0.04, segments=16)
    return chair


def build_bust_executive_glb(officer_id, p, bust):
    """Seat with a portrait-generated bust, a matching lower torso, chair, nameplate and beacon."""
    meta = bust["meta"]
    suit = list(meta["bottomColor"][:3]) + [1.0]
    materials = [
        {"name": f"ChairLeather_{officer_id}", "baseColor": [0.10, 0.11, 0.13, 1.0], "metallic": 0.10, "roughness": 0.52},
        {"name": f"ChairFrame_{officer_id}", "baseColor": [0.22, 0.23, 0.26, 1.0], "metallic": 0.78, "roughness": 0.32},
        {"name": f"Suit_{officer_id}", "baseColor": suit, "metallic": 0.03, "roughness": 0.78},
        {"name": f"Accent_{officer_id}", "baseColor": p["accent"], "metallic": 0.35, "roughness": 0.35, "emissive": [c * 0.18 for c in p["accent"][:3]]},
        {"name": f"Portrait_{officer_id}", "baseColor": [1.0, 1.0, 1.0, 1.0], "metallic": 0.0, "roughness": 0.62, "image": bust["image"]},
    ]
    chair = build_chair(p, officer_id)
    sc = bust["scale"]
    w = max(0.30, min(0.50, meta["bottomWidth"] * sc * 0.92))
    d = max(0.18, min(0.30, meta["bottomDepth"] * sc * 0.85))
    top = bust["bottomY"] + 0.06
    lower = MeshBuilder()
    lower.add_sphere(0.0, (0.50 + top) / 2, 0.0, w / 2, (top - 0.50) / 2 + 0.05, d / 2, lat=14, lon=20)
    # thighs resting on the seat, mostly hidden by the table
    lower.add_box(-0.10, 0.53, 0.16, 0.15, 0.13, 0.40)
    lower.add_box(0.10, 0.53, 0.16, 0.15, 0.13, 0.40)
    nameplate = MeshBuilder()
    nameplate.add_box(0.0, 0.805, 0.44, 0.28, 0.05, 0.06)
    beacon = MeshBuilder()
    beacon.add_cylinder(0.0, 0.788, 0.54, 0.055, 0.018, segments=16)
    meshes = [
        {"name": f"ExecutiveChairMesh_{officer_id}", "builder": chair, "material": 0},
        {"name": f"LowerTorsoMesh_{officer_id}", "builder": lower, "material": 2},
        {"name": f"BustMesh_{officer_id}", "builder": bust["builder"], "material": 4},
        {"name": f"NameplateMesh_{officer_id}", "builder": nameplate, "material": 1},
        {"name": f"SpeakerBeaconMesh_{officer_id}", "builder": beacon, "material": 3},
    ]
    nodes = [
        {"name": f"SeatRoot_{officer_id}", "children": [1, 2, 3, 4, 5]},
        {"name": f"ExecutiveChair_{officer_id}", "mesh": 0},
        {"name": f"LowerTorso_{officer_id}", "mesh": 1},
        {"name": f"Bust_{officer_id}", "mesh": 2},
        {"name": f"Nameplate_{officer_id}", "mesh": 3},
        {"name": f"SpeakerBeacon_{officer_id}", "mesh": 4},
    ]
    return pack_glb(nodes, materials, meshes)


SEAT_ANGLES_DEG = {
    "alex": -90.0,
    "marcus": -128.0,
    "priya": -166.0,
    "elena": 156.0,
    "nadia": 118.0,
    "adrian": -52.0,
    "morgan": -14.0,
    "daniel": 24.0,
    "samira": 62.0,
}


def compute_seat_transform(officer_id: str):
    deg = SEAT_ANGLES_DEG[officer_id]
    rad = math.radians(deg)
    rx, rz = 3.32, 1.88
    cx, cz = 0.0, -0.25
    x = round(cx + math.cos(rad) * rx, 4)
    z = round(cz + math.sin(rad) * rz, 4)
    dx, dz = cx - x, cz - z
    rot_y = round(math.atan2(dx, dz), 4)
    return {"position": [x, 0.0, z], "rotationY": rot_y}


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    boardroom = json.loads(BOARDROOM_JSON.read_text(encoding="utf-8"))

    env_bytes, env_tris, env_mats, env_nodes = build_environment_glb()
    (OUT_DIR / "boardroom-environment.glb").write_bytes(env_bytes)

    seats_manifest = []
    for seat in boardroom["seats"]:
        oid = seat["officerId"]
        glb_bytes, tris, mats, nodes = build_executive_glb(oid)
        (OUT_DIR / f"{oid}.glb").write_bytes(glb_bytes)
        seats_manifest.append(
            {
                "officerId": oid,
                "seatId": seat["seatId"],
                "displayOrder": seat["displayOrder"],
                "path": f"presentation/models/{oid}.glb",
                "portraitReference": f"public/portraits/{oid}.png",
                "faceUvBox": EXECUTIVE_PROFILES[oid]["faceUvBox"],
                "bytes": len(glb_bytes),
                "sha256": hashlib.sha256(glb_bytes).hexdigest(),
                "gitBlobSha1": git_blob_sha1(glb_bytes),
                "triangles": tris,
                "materials": mats,
                "nodes": nodes,
                "accentColor": EXECUTIVE_PROFILES[oid]["accent"][:3],
                "seatTransform": compute_seat_transform(oid),
                "fallback": "text-and-original-portrait",
                "bustSource": {
                    "path": f"presentation/sources/busts/{oid}.glb",
                    "sha256": hashlib.sha256((BUST_DIR / f"{oid}.glb").read_bytes()).hexdigest(),
                    "generator": "microsoft/TRELLIS-image-large (MIT), generated locally from the canonical portrait",
                },
            }
        )

    manifest = {
        "schemaVersion": 1,
        "kind": "presentation-only",
        "authority": "none",
        "coordinateSystem": "glTF-2.0-right-handed-Y-up-meters",
        "generator": "tools/build-boardroom-assets.py",
        "rights": "original-procedural-local-authored; busts generated locally from the canonical portraits with TRELLIS (MIT)",
        "environment": {
            "path": "presentation/models/boardroom-environment.glb",
            "bytes": len(env_bytes),
            "sha256": hashlib.sha256(env_bytes).hexdigest(),
            "gitBlobSha1": git_blob_sha1(env_bytes),
            "triangles": env_tris,
            "materials": env_mats,
            "nodes": env_nodes,
        },
        "seats": seats_manifest,
    }
    (OUT_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Generated 1 environment + {len(seats_manifest)} portrait-faithful executive GLB assets in {OUT_DIR}")


if __name__ == "__main__":
    main()
