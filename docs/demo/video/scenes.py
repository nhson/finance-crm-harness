"""The narrated sentences of scenes.js, in order."""
import json
import subprocess
from pathlib import Path

HERE = Path(__file__).parent
JS = "const s=require('fs').readFileSync('scenes.js','utf8');console.log(JSON.stringify(new Function(s+';return SCENES')().map(x=>x.say)))"


def sentences() -> list[str]:
    return json.loads(subprocess.check_output(["node", "--input-type=commonjs", "-e", JS], cwd=HERE))
