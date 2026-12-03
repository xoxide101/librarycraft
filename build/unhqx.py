"""Decode a BinHex 4.0 (.hqx) file; writes the data fork to the output path."""
import re, struct, sys

CH = '!"#$%&\'()*+,-012345689@ABCDEFGHIJKLMNPQRSTUVXYZ[`abcdefhijklmpqr'


def decode(path):
    txt = open(path, encoding='latin-1').read()
    body = txt[txt.index(':') + 1: txt.rindex(':')]
    body = re.sub(r'\s+', '', body)
    tab = {c: i for i, c in enumerate(CH)}
    bits, nb, raw = 0, 0, bytearray()
    for c in body:
        bits = (bits << 6) | tab[c]
        nb += 6
        if nb >= 8:
            nb -= 8
            raw.append((bits >> nb) & 255)
            bits &= (1 << nb) - 1
    out = bytearray()
    i = 0
    while i < len(raw):
        b = raw[i]
        if b == 0x90:
            n = raw[i + 1]
            if n == 0:
                out.append(0x90)
            else:
                out.extend(bytes([out[-1]]) * (n - 1))
            i += 2
        else:
            out.append(b)
            i += 1
    nl = out[0]
    name = bytes(out[1:1 + nl]).decode('latin-1')
    p = 1 + nl + 1
    ftype, creator, flags, dlen, rlen = struct.unpack('>4s4sHII', out[p:p + 18])
    p += 18 + 2
    return name, ftype, dlen, bytes(out[p:p + dlen])


if __name__ == '__main__':
    name, ftype, dlen, data = decode(sys.argv[1])
    print(name, ftype, dlen)
    open(sys.argv[2], 'wb').write(data)
