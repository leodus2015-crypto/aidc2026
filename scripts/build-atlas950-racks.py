#!/usr/bin/env python3
"""Build the Atlas 950 cabinet GLBs and an optional three-view preview (Pillow)."""

import argparse
import json
import math
import struct
from collections import defaultdict
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[1] / 'assets/mdes-3d/atlas950-superpod'
WIDTH, HEIGHT, DEPTH = 0.60, 2.25, 1.40
VIDEO = 'https://www.youtube.com/watch?v=qrm55a1Gq6Q'
SLOT_REFERENCE = 'https://blog.csdn.net/weixin_48576628/article/details/164374451'
FINISHES = {
    'Frame': ('34404b', 0.26), 'Side': ('202932', 0.26), 'Blank': ('29323d', 0.25),
    'Blade': ('414e5e', 0.36), 'Metal': ('7e929e', 0.65), 'Recess': ('111923', 0.10),
    'Fastener': ('a3b5c2', 0.55), 'Latch': ('a54f4f', 0.20), 'Status': ('72c7a2', 0.0),
    'Fiber': ('70d7de', 0.04), 'Pull tab': ('d8b26d', 0.28),
    'Copper': ('c48663', 0.55), 'Board': ('416960', 0.18),
}

def difference(a, b):
    return tuple(x - y for x, y in zip(a, b))

def dot(a, b):
    return sum(x * y for x, y in zip(a, b))

def cross(a, b):
    return (a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0])

def unit(a):
    length = math.sqrt(dot(a, a))
    return tuple(x / length for x in a)

def rgb(hex_color):
    return tuple(bytes.fromhex(hex_color))

class Model:
    def __init__(self):
        self.faces = defaultdict(list)

    def face(self, finish, *points):
        a, b, c = points[:3]
        normal = unit(cross(difference(b, a), difference(c, a)))
        self.faces[finish].append((normal, points))

    def box(self, finish, x, y, z, w, h, d):
        p = [(x + i*w/2, y + j*h/2, z + k*d/2)
             for k in (-1, 1) for j in (-1, 1) for i in (-1, 1)]
        for indices in ((0,2,3,1), (4,5,7,6), (0,4,6,2),
                        (1,3,7,5), (0,1,5,4), (2,6,7,3)):
            self.face(finish, *(p[i] for i in indices))

    def tube(self, finish, points, radius, sides=8):
        rings = []
        for index, point in enumerate(points):
            axis = unit(difference(points[min(index+1, len(points)-1)], points[max(0, index-1)]))
            right = unit(cross(axis, (0, 0, 1) if abs(axis[2]) < 0.95 else (0, 1, 0)))
            up = cross(axis, right)
            rings.append([
                tuple(p + radius*(r*math.cos(a) + u*math.sin(a)) for p, r, u in zip(point, right, up))
                for i in range(sides) for a in [2*math.pi*i/sides]
            ])
        self.face(finish, *reversed(rings[0]))
        self.face(finish, *rings[-1])
        for start, end in zip(rings, rings[1:]):
            for i in range(sides):
                j = (i+1) % sides
                self.face(finish, start[i], start[j], end[j], end[i])

    def z_panel(self, finish, x, y, w, h, layer=0, rear=False):
        sign = -1 if rear else 1
        self.box(finish, x, y, sign*(0.595 + layer*0.005), w, h, 0.010)

def curve(a, b, c, d, samples=9):
    return [tuple((1-t)**3*w + 3*(1-t)**2*t*x + 3*(1-t)*t*t*y + t**3*z
                  for w, x, y, z in zip(a, b, c, d))
            for i in range(samples) for t in [i/(samples-1)]]

def slot(first, count=1):
    return 0.076 + (first - 1 + count/2) * 0.048

def cabinet(interconnect=False):
    m = Model()
    m.box('Frame', 0, 0.029, 0, WIDTH, 0.058, DEPTH)
    m.box('Frame', 0, HEIGHT-0.029, 0, WIDTH, 0.058, DEPTH)
    for z in (-0.643, 0.643):
        m.box('Side', 0, 1.125, z/1.11, 0.525, 2.13, 0.028)
        for x in (-0.278, 0.278):
            m.box('Frame', x, 1.125, z, 0.041, 2.21, 0.098)
            for y in (0.16, 0.58, 1.00, 1.42, 1.84, 2.09):
                m.z_panel('Recess', x, y, 0.012, 0.021, 19, rear=z < 0)
    for x in (-0.288, 0.288):
        if interconnect and x > 0:
            # The exhibit cutaway exposes the cold plates behind its side window.
            for y, h in ((0.23, 0.35), (2.04, 0.31)):
                m.box('Side', x, y, 0, 0.020, h, 1.22)
            for z in (-0.49, 0.49):
                m.box('Side', x, 1.13, z, 0.020, 1.47, 0.24)
        else:
            m.box('Side', x, 1.125, 0, 0.020, 2.13, 1.22)
            m.box('Frame', x*1.038, 1.12, -0.016, 0.002, 2.10, 0.010)
    return m

def front_handle(m, y, x=-0.228):
    m.z_panel('Latch', x, y, 0.012, 0.026, 4)
    m.z_panel('Fastener', x, y, 0.009, 0.012, 5)

def compute_front(m):
    for first, count in ((1,1), (2,2), (4,2), (6,2), (8,2), (10,2), (12,1), (22,1),
                         (32,2), (34,2), (37,2)):
        m.z_panel('Blank', 0, slot(first,count), .485, .048*count-.004)
    for first, kind in [(13,'io'), (27,'io'), (36,'io'),
                        *((i,'cpu') for i in (14,15,16,17,28,29,30,31)),
                        *((i,'npu') for i in (18,19,20,21,23,24,25,26))]:
        y = slot(first)
        m.z_panel('Blade', 0, y, .487, .043)
        front_handle(m, y)
        m.z_panel('Status', -.208, y+.012, .006, .004, 5)
        for j in range(5):
            for i in range(5):
                m.z_panel('Recess', -.183 + i*.011 + (j%2)*.003, y-.014+j*.007, .006, .004, 2)
        if kind == 'npu':
            # Recessed diagonal pattern across the horizontal NPU fascia (01:17).
            m.z_panel('Blade', .054, y, .333, .036, 1)
            for i in range(7):
                x = -.106 + i*.048
                m.tube('Recess', [(x,y,.607),(x+.024,y+.017,.607),(x+.048,y,.607),
                                  (x+.024,y-.017,.607),(x,y,.607)], .0009, sides=4)
        else:
            for x in ((-.044,.071,.185) if kind == 'cpu' else (-.047,.018,.083,.148,.213)):
                m.z_panel('Metal', x,y,.058 if kind == 'cpu' else .039,.027,2)
                m.z_panel('Recess', x,y,.041 if kind == 'cpu' else .026,.014,3)
    for first in (39, 41, 43):
        m.z_panel('Blade', -.143, slot(first,2), .183, .089)
        m.z_panel('Recess', -.151, slot(first,2), .113, .033, 2)
        front_handle(m, slot(first,2), -.077)
    for first in range(39,45):
        for x in (-.013,.083,.179):
            y = slot(first)
            m.z_panel('Blade', x, y, .088, .042)
            for offset in (-.009,0,.009):
                m.z_panel('Recess', x-.008,y+offset,.047,.004,2)
            m.z_panel('Status', x+.030,y,.008,.008,3)

def compute_rear(m):
    # Four orthogonal LingQu L1 blades. The fiber placement is illustrative (01:46–02:56).
    for i in range(4):
        x = (i-1.5)*.112
        m.z_panel('Metal', x, 1.145, .102, 1.18, 1, rear=True)
        for j in range(20):
            for dx in (-.031, -.010, .011, .032):
                m.z_panel('Recess',x+dx,1.29+j*.019,.011,.007,3,rear=True)
        trunk = x+.035
        for j in range(7):
            y = .674 + j*.075
            port = x-.025
            m.z_panel('Recess', port,y,.043,.044,2,rear=True)
            m.box('Metal', port,y,-.626,.034,.022,.043)
            m.tube('Pull tab', [(port-.014,y,-.644),(port-.014,y,-.662),
                               (port+.014,y,-.662),(port+.014,y,-.644)], .0023, sides=5)
            m.tube('Fiber', curve((port,y,-.651),(port+.002,y-.034,-.689),
                                  (trunk,y-.036,-.690),(trunk,y+.055,-.688)), .0033, sides=6)
        for lane in (-.009,0,.009):
            end_x = .187 + i*.012 + lane
            m.tube('Fiber', [(trunk+lane,.64,-.682),(trunk+lane,1.56,-.682)] +
                   curve((trunk+lane,1.60,-.681),(trunk+lane,1.87,-.680),
                         (end_x,1.70,-.680),(end_x,1.96,-.670)) +
                   [(end_x,2.14,-.655)], .0034, sides=6)
        for y in (.71,1.02,1.40,1.62):
            m.box('Recess', trunk,y,-.682,.026,.018,.015)
        m.z_panel('Fastener', x,.52,.050,.059,4,rear=True)
    for first in (38, 40, 42):
        y = slot(first,2)
        m.z_panel('Blade', 0,y,.475,.085,1,rear=True)
        m.z_panel('Metal', -.075,y,.277,.027,3,rear=True)
        m.z_panel('Recess', -.069,y,.154,.016,4,rear=True)
    for x in (-.218,.218):
        m.tube('Metal', [(x,.30,-.615),(x,.54,-.615)], .011)
        m.box('Blade', x,.50,-.616,.042,.047,.040)

def interconnect_faces(m):
    for y, h in ((.235,.30),(1.615,.23),(1.91,.34),(2.13,.071)):
        m.z_panel('Blank',0,y,.490,h)
        front_handle(m, y, .215)
    for i in range(4):
        y = .48+i*.258
        m.z_panel('Blade', 0,y,.488,.246)
        m.z_panel('Blade', 0,y,.488,.246,rear=True)
        for row in (-.056,.056):
            for x in (-.151,-.051,.051,.151):
                m.z_panel('Recess',x,y+row,.081,.087,2)
                m.tube('Metal',[(x,y+row,.606),(x,y+row,.611)],.031,sides=16)
                m.tube('Recess',[(x,y+row,.612),(x,y+row,.614)],.025,sides=16)
                m.tube('Blade',[(x,y+row,.615),(x,y+row,.618)],.009,sides=10)
                for j in range(5):
                    a = 2*math.pi*j/5
                    m.tube('Blade',[(x+.006*math.cos(a),y+row+.006*math.sin(a),.616),
                                   (x+.022*math.cos(a+.40),y+row+.022*math.sin(a+.40),.616)],
                           .003,sides=4)
        m.z_panel('Latch', .219,y,.013,.145,3)
        for j in range(12):
            x = (j-5.5)*.034
            for row in (-.076,-.026,.026,.076):
                m.z_panel('Metal',x,y+row,.023,.024,3,rear=True)
                m.z_panel('Recess',x,y+row,.014,.011,4,rear=True)
    # Cold plate and tubing visible through the prototype side inspection window (04:05).
    m.box('Board', .239,1.13,0,.015,1.42,.67)
    m.box('Frame', .253,1.13,.241,.018,1.21,.065)
    for y in (.73,.94,1.15,1.36,1.57):
        m.box('Copper', .265,y,-.055,.032,.148,.236)
        m.box('Metal', .267,y,-.220,.038,.112,.062)
    for offset in (-.023,0,.023):
        z = -.235 + offset
        m.tube('Copper', [(.273,.435,z),(.273,1.62,z)] +
               curve((.273,1.64,z),(.273,1.82,z),(.273,1.85,.225+offset),(.273,1.68,.225+offset)) +
               [(.273,.55,.225+offset)], .009)

def write_glb(model, path, title):
    data = {
        'asset': {'version':'2.0', 'generator':'AIDC Atlas 950 rack builder'},
        'scene': 0, 'scenes': [{'nodes':[0]}], 'nodes': [{'name':title,'mesh':0}],
        'meshes': [{'name':title,'primitives':[]}], 'materials':[],
        'accessors':[], 'bufferViews':[],
        'extras': {'referenceVideo':VIDEO,'slotReference':SLOT_REFERENCE,'frontAxis':'+Z',
                   'dimensionsM':{'width':WIDTH,'height':HEIGHT,'depth':DEPTH},
                   'modelType':'Exhibit-based visual reconstruction'},
    }
    stream = bytearray()

    def accessor(values, target, kind, component, fmt, bounds=False):
        index = len(data['accessors'])
        start = len(stream)
        stream.extend(struct.pack(f'<{len(values)}{fmt}', *values))
        data['bufferViews'].append({'buffer':0,'byteOffset':start,'byteLength':len(stream)-start,'target':target})
        size = 3 if kind == 'VEC3' else 1
        entry = {'bufferView':index,'componentType':component,'count':len(values)//size,'type':kind}
        if bounds:
            entry.update(min=[min(values[i::size]) for i in range(size)],
                         max=[max(values[i::size]) for i in range(size)])
        data['accessors'].append(entry)
        return index

    for finish, faces in model.faces.items():
        positions, normals, indices = [], [], []
        for normal, points in faces:
            first = len(positions)//3
            for point in points:
                positions.extend(point)
                normals.extend(normal)
            for i in range(1,len(points)-1):
                indices.extend((first,first+i,first+i+1))
        color, metal = FINISHES[finish]
        linear = [c/255/12.92 if c < 11 else ((c/255+.055)/1.055)**2.4 for c in rgb(color)]
        material = len(data['materials'])
        data['materials'].append({'name':finish,'pbrMetallicRoughness':{
            'baseColorFactor':[*linear,1],'metallicFactor':metal,'roughnessFactor':.58}})
        data['meshes'][0]['primitives'].append({
            'attributes':{'POSITION':accessor(positions,34962,'VEC3',5126,'f',True),
                          'NORMAL':accessor(normals,34962,'VEC3',5126,'f')},
            'indices':accessor(indices,34963,'SCALAR',5125,'I'),'material':material,
        })
    data['buffers'] = [{'byteLength':len(stream)}]
    header = json.dumps(data, separators=(',',':')).encode()
    header += b' ' * (-len(header)%4)
    path.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(header)+len(stream))
                     + struct.pack('<I4s',len(header),b'JSON') + header
                     + struct.pack('<I4s',len(stream),b'BIN\0') + stream)

def paint_triangle(image, depth, points, color):
    (x0,y0,z0), (x1,y1,z1), (x2,y2,z2) = points
    area = (x1-x0)*(y2-y0) - (x2-x0)*(y1-y0)
    if abs(area) < 1e-7:
        return
    width, height = image.size
    pixels = image.load()
    x_min = max(0, math.floor(min(x0,x1,x2)))
    x_max = min(width-1, math.ceil(max(x0,x1,x2)))
    y_min = max(0, math.floor(min(y0,y1,y2)))
    y_max = min(height-1, math.ceil(max(y0,y1,y2)))
    du, dv = (y2-y0)/area, (y0-y1)/area
    dz = du*(z1-z0) + dv*(z2-z0)
    for y in range(y_min,y_max+1):
        sy = y+.5-y0
        u = (x_min+.5-x0)*du - sy*(x2-x0)/area
        v = sy*(x1-x0)/area + (x_min+.5-x0)*dv
        z = z0 + u*(z1-z0) + v*(z2-z0)
        offset = y*width
        for x in range(x_min,x_max+1):
            if u >= 0 and v >= 0 and u+v <= 1 and z > depth[offset+x]:
                depth[offset+x] = z
                pixels[x,y] = color
            u, v, z = u+du, v+dv, z+dz


def write_preview(compute, interconnect, path):
    from PIL import Image, ImageDraw, ImageFont

    img = Image.new('RGB', (1800,1140), '#eef3f6')
    draw = ImageDraw.Draw(img)
    font = ImageFont.load_default
    draw.text((75,61),'Atlas 950 SuperPoD',font=font(57),fill='#111f2d')
    draw.text((78,136),'Cabinet study  /  WAIC 2026 prototype',font=font(25),fill='#496075')
    views = ((compute,(.36,.18,1),'Compute cabinet','CPU / NPU blade fascia'),
             (compute,(-.31,.15,-1),'Compute cabinet, rear','LingQu blades / 800G optics / fiber'),
             (interconnect,(.91,.15,1),'LingQu interconnect cabinet','Fan modules / cold-plate cutaway'))
    light = unit((-.45,.85,.56))
    for i, (model, camera, title, subtitle) in enumerate(views):
        x = 66 + 563*i
        draw.rounded_rectangle((x, 195, x+544, 1045),22,fill='#f9fbfd',outline='#dce5eb',width=2)
        preview = Image.new('RGB',(1080,1470),'#f9fbfd')
        ImageDraw.Draw(preview).ellipse((214,1302,874,1400),fill='#e3eaef')
        forward = unit(camera)
        right = unit(cross((0,1,0),forward))
        up = cross(forward,right)
        depth = [-math.inf] * (preview.width * preview.height)
        for finish, faces in model.faces.items():
            color = rgb(FINISHES[finish][0])
            for normal, points in faces:
                if dot(normal, forward) <= 0:
                    continue
                facing_light = .75+max(0,dot(normal,light))*.31
                lit = tuple(min(255,round((c+18)*facing_light)) for c in color)
                vertices = [(540+dot(p,right)*548, 1355-dot(p,up)*548, dot(p,forward))
                            for p in points]
                for j in range(1,len(vertices)-1):
                    paint_triangle(preview,depth,(vertices[0],vertices[j],vertices[j+1]),lit)
        img.paste(preview.resize((540,735),Image.Resampling.LANCZOS),(x+2,221))
        draw.text((x+32,949),title,font=font(29),fill='#152638')
        draw.text((x+32,990),subtitle,font=font(20),fill='#486174')
    draw.text((78,1081),'Nominal model envelope   600 W  x  1400 D  x  2250 H mm',
              font=font(22), fill='#486174')
    img.save(path)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', action='store_true')
    args = parser.parse_args()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    compute = cabinet()
    compute_front(compute)
    compute_rear(compute)
    interconnect = cabinet(interconnect=True)
    interconnect_faces(interconnect)
    write_glb(compute, OUTPUT/'atlas950-compute.glb', 'Atlas 950 compute cabinet')
    write_glb(interconnect, OUTPUT/'atlas950-interconnect.glb', 'Atlas 950 LingQu interconnect cabinet')
    if args.preview:
        write_preview(compute, interconnect, OUTPUT/'atlas-950-superpod-rack-render.png')
    # Re-apply AIDC provenance + geometric fingerprint after rebuild.
    import subprocess
    import sys
    stamp = Path(__file__).resolve().parent / 'stamp-mdes-3d.py'
    subprocess.check_call([sys.executable, str(stamp),
                           str(OUTPUT / 'atlas950-compute.glb'),
                           str(OUTPUT / 'atlas950-interconnect.glb')])

if __name__ == '__main__':
    main()
