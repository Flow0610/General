import sys, json, re, base64, pathlib
root = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2])
voice = (root/"3sln-donki-lle-voice-multi-0.1.1/package/voice.js").read_text()
meta = json.loads(voice[voice.index("{"):voice.rindex("}")+1])
dirs = {"@3sln/donki-lle-voice-multi":"3sln-donki-lle-voice-multi-0.1.1",
        "@3sln/donki-lle-voice-multi-2":"3sln-donki-lle-voice-multi-2-0.1.1",
        "@3sln/donki-lle-voice-multi-3":"3sln-donki-lle-voice-multi-3-0.1.1"}
for name, f in meta["files"].items():
    buf = bytearray()
    for part in f["parts"]:
        pkg, rest = part.rsplit("@0.1.1/", 1)
        txt = (root/dirs[pkg]/"package"/rest).read_text()
        m = re.fullmatch(r'\s*export default "([A-Za-z0-9+/=]*)";\s*', txt)
        assert m, part
        buf += base64.b64decode(m.group(1))
    assert len(buf) == f["size"], (name, len(buf), f["size"])
    (out/name).write_bytes(buf); print(name, len(buf))
