"""Pronunciation for LibraryCraft, built offline from the CMU Pronouncing Dictionary (US English, ARPAbet) and ipa-dict (IPA),
with Wiktionary IPA as a last resort. For each word it produces: dotted IPA with stress marks, a plain-letters respelling
with the stressed syllable in capitals ("pruh-kras-tuh-NAY-shuhn"), and the usual orthographic hyphenation.

CMU dict: BSD-style licence (Carnegie Mellon University). ipa-dict: MIT. Hyphenation: pyphen (LGPL/MPL).
"""
import re
from pathlib import Path

VOWELS = {'AA', 'AE', 'AH', 'AO', 'AW', 'AY', 'EH', 'ER', 'EY', 'IH', 'IY', 'OW', 'OY', 'UH', 'UW'}
IPA_V = {'AA': 'ɑ', 'AE': 'æ', 'AH1': 'ʌ', 'AH2': 'ʌ', 'AH0': 'ə', 'AO': 'ɔ', 'AW': 'aʊ', 'AY': 'aɪ', 'EH': 'ɛ', 'ER1': 'ɝ', 'ER2': 'ɝ', 'ER0': 'ɚ',
         'EY': 'eɪ', 'IH': 'ɪ', 'IY': 'i', 'OW': 'oʊ', 'OY': 'ɔɪ', 'UH': 'ʊ', 'UW': 'u'}
IPA_C = {'B': 'b', 'CH': 'tʃ', 'D': 'd', 'DH': 'ð', 'F': 'f', 'G': 'ɡ', 'HH': 'h', 'JH': 'dʒ', 'K': 'k', 'L': 'l', 'M': 'm', 'N': 'n', 'NG': 'ŋ', 'P': 'p',
         'R': 'ɹ', 'S': 's', 'SH': 'ʃ', 'T': 't', 'TH': 'θ', 'V': 'v', 'W': 'w', 'Y': 'j', 'Z': 'z', 'ZH': 'ʒ'}
RESP_V = {'AA': 'ah', 'AE': 'a', 'AH': 'uh', 'AO': 'aw', 'AW': 'ow', 'AY': 'eye', 'EH': 'eh', 'ER': 'ur', 'EY': 'ay', 'IH': 'ih', 'IY': 'ee', 'OW': 'oh', 'OY': 'oy', 'UH': 'oo', 'UW': 'oo'}
RESP_C = {'CH': 'ch', 'DH': 'th', 'JH': 'j', 'NG': 'ng', 'SH': 'sh', 'TH': 'th', 'ZH': 'zh', 'Y': 'y', 'HH': 'h'}
# consonant clusters that may begin a syllable (so "pro-cras" not "proc-ras")
ONSET2 = {('P', 'L'), ('P', 'R'), ('B', 'L'), ('B', 'R'), ('T', 'R'), ('D', 'R'), ('K', 'L'), ('K', 'R'), ('K', 'W'), ('G', 'L'), ('G', 'R'), ('F', 'L'), ('F', 'R'),
          ('TH', 'R'), ('SH', 'R'), ('T', 'W'), ('D', 'W'), ('G', 'W'), ('S', 'P'), ('S', 'T'), ('S', 'K'), ('S', 'M'), ('S', 'N'), ('S', 'L'), ('S', 'W'), ('S', 'F'),
          ('HH', 'Y'), ('P', 'Y'), ('B', 'Y'), ('K', 'Y'), ('M', 'Y'), ('F', 'Y'), ('V', 'Y')}
ONSET3 = {('S', 'P', 'L'), ('S', 'P', 'R'), ('S', 'T', 'R'), ('S', 'K', 'R'), ('S', 'K', 'W'), ('S', 'K', 'L'), ('S', 'P', 'Y'), ('S', 'T', 'Y'), ('S', 'K', 'Y')}


LAX = {'AE', 'EH', 'IH', 'AH', 'UH'}


def split_stress(ph):
    m = re.match(r'^([A-Z]+)([012])?$', ph)
    return (m.group(1), int(m.group(2)) if m.group(2) else None) if m else (ph, None)


def legal_onset(cl):
    if len(cl) == 1:
        return cl[0] != 'NG'
    if len(cl) == 2:
        return tuple(cl) in ONSET2
    if len(cl) == 3:
        return tuple(cl) in ONSET3
    return False


def syllabify(phs):
    """phs: list of (phoneme, stress or None). Returns a list of syllables; each is a list of (phoneme, stress)."""
    vi = [i for i, (p, s) in enumerate(phs) if p in VOWELS]
    if not vi:
        return [phs] if phs else []
    bounds = [0]
    for a, b in zip(vi, vi[1:]):
        cl = [p for p, _ in phs[a + 1:b]]
        take = 0
        for n in range(min(3, len(cl)), 0, -1):
            if legal_onset(cl[-n:]):
                take = n
                break
        # a stressed short vowel cannot end a syllable: keep one consonant with it (kras-tuh, dip-ih-tee)
        if take == len(cl) and take > 0 and phs[a][0] in LAX and (phs[a][1] or 0) in (1, 2):
            take -= 1
        bounds.append(b - take)
    out = []
    for k, st in enumerate(bounds):
        en = bounds[k + 1] if k + 1 < len(bounds) else len(phs)
        out.append(phs[st:en])
    return out


def syl_stress(syl):
    for p, s in syl:
        if p in VOWELS:
            return s or 0
    return 0


def ipa_of(syl):
    out = ''
    for p, s in syl:
        if p in VOWELS:
            key = p if p in ('AA', 'AE', 'AO', 'AW', 'AY', 'EH', 'EY', 'IH', 'IY', 'OW', 'OY', 'UH', 'UW') else p + str(s if s is not None else 0)
            if p == 'AH' and s is None:
                key = 'AH0'
            out += IPA_V.get(key, '')
        else:
            out += IPA_C.get(p, p.lower())
    return out


def resp_of(syl):
    out = ''
    for p, s in syl:
        if p in VOWELS:
            out += 'uh' if p == 'AH' and (s in (None, 0)) else ('y' if p == 'AY' and len(syl) > 1 else RESP_V[p])
        else:
            out += RESP_C.get(p, p.lower())
    return out


def render(phs):
    """-> (ipa with dots and stress marks, respelling with the main stress in capitals) or None"""
    syls = syllabify(phs)
    if not syls:
        return None
    ipa, resp = [], []
    top = max((syl_stress(s) for s in syls), default=0)
    only_one = len(syls) == 1
    for s in syls:
        st = syl_stress(s)
        mark = 'ˈ' if st == 1 and not only_one else 'ˌ' if st == 2 else ''
        ipa.append(mark + ipa_of(s))
        r = resp_of(s)
        resp.append(r.upper() if (st == 1 and not only_one) else r)
    return '.'.join(ipa).replace('.ˈ', 'ˈ').replace('.ˌ', 'ˌ'), '-'.join(resp)


# ---- CMU dictionary -------------------------------------------------------------------------------------------
def load_cmu(path):
    out = {}
    for line in open(path, encoding='latin-1'):
        if line.startswith(';;;'):
            continue
        parts = line.split('#')[0].split()
        if len(parts) < 2:
            continue
        w = parts[0]
        if re.search(r'\(\d+\)$', w):
            continue            # keep the first (usual) pronunciation
        out[w.lower()] = [split_stress(p) for p in parts[1:]]
    return out


# ---- IPA (ipa-dict, Wiktionary) -> the same phoneme list ------------------------------------------------------
IPA_TOK = [('tʃ', ('CH', None)), ('dʒ', ('JH', None)), ('ʧ', ('CH', None)), ('ʤ', ('JH', None)), ('aɪ', ('AY', None)), ('aʊ', ('AW', None)), ('eɪ', ('EY', None)), ('oʊ', ('OW', None)),
           ('əʊ', ('OW', None)), ('ɔɪ', ('OY', None)), ('ɑ', ('AA', None)), ('ɒ', ('AA', None)), ('æ', ('AE', None)), ('a', ('AE', None)), ('ʌ', ('AH', 1)), ('ə', ('AH', 0)), ('ɐ', ('AH', 0)),
           ('ɔ', ('AO', None)), ('ɛ', ('EH', None)), ('e', ('EH', None)), ('ɝ', ('ER', 1)), ('ɚ', ('ER', 0)), ('ɜ', ('ER', 1)), ('ɪ', ('IH', None)), ('ɨ', ('IH', None)), ('i', ('IY', None)),
           ('ʊ', ('UH', None)), ('u', ('UW', None)), ('o', ('OW', None)), ('b', ('B', None)), ('d', ('D', None)), ('ð', ('DH', None)), ('f', ('F', None)), ('ɡ', ('G', None)), ('g', ('G', None)),
           ('h', ('HH', None)), ('k', ('K', None)), ('l', ('L', None)), ('ɫ', ('L', None)), ('m', ('M', None)), ('n', ('N', None)), ('ŋ', ('NG', None)), ('p', ('P', None)), ('ɹ', ('R', None)),
           ('r', ('R', None)), ('ɾ', ('T', None)), ('s', ('S', None)), ('ʃ', ('SH', None)), ('t', ('T', None)), ('θ', ('TH', None)), ('v', ('V', None)), ('w', ('W', None)), ('ʍ', ('W', None)),
           ('j', ('Y', None)), ('z', ('Z', None)), ('ʒ', ('ZH', None)), ('x', ('K', None)), ('ɲ', ('N', None)), ('ɬ', ('L', None))]


def ipa_to_phones(ipa):
    """Parse an IPA string into [(phoneme, stress)] applying ˈ ˌ to the next vowel. Returns None if nothing usable."""
    ipa = ipa.strip().strip('/[]').split(',')[0].strip()
    ipa = re.sub(r'[\s.‿ːˑ()ʰʲˠˤ̩̯̃ʼ]', lambda m: '', ipa) if False else ipa
    phs, pending, i = [], None, 0
    while i < len(ipa):
        c = ipa[i]
        if c == 'ˈ':
            pending = 1; i += 1; continue
        if c == 'ˌ':
            pending = 2; i += 1; continue
        hit = next(((a, b) for a, b in IPA_TOK if ipa.startswith(a, i)), None)
        if not hit:
            i += 1; continue
        a, (p, s) = hit
        i += len(a)
        if p in VOWELS:
            st = pending if pending else (s if s is not None else 0)
            if p == 'AH' and s == 0 and pending:
                st = pending
            if p == 'AH' and not pending and s is None:
                st = 0
            phs.append((p, st if p != 'AH' or pending else (0 if s == 0 else 0)))
            pending = None
        else:
            phs.append((p, None))
    return phs or None


def hyphenate(word, dic):
    if not re.fullmatch(r"[a-z']+", word) or len(word) < 4:
        return ''
    h = dic.inserted(word, '-')
    return h if '-' in h else ''
