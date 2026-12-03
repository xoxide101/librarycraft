import struct, sys
d = open(sys.argv[1], 'rb').read()
n, = struct.unpack('>H', d[4:6])
print('files', n)
p = 22
k = 0
while p < len(d) - 112 and k < 40:
    h = d[p:p + 112]
    rm, dm, nl = h[0], h[1], h[2]
    name = h[3:3 + nl]
    rl, dl, rc, dc = struct.unpack('>IIII', h[84:100])
    print(rm, dm, name, rl, dl, rc, dc)
    p += 112 if rm in (32, 33) else 112 + rc + dc
    k += 1
