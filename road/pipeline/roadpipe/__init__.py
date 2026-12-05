"""The road pipeline. It reuses the cyclocross clients (cx/pipeline/cxpipe: DataRide, the UCI calendar, names,
fetching) with the discipline as a setting; this puts them on the import path."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
CACHE = ROOT / "road" / "cache"
DATA = ROOT / "public" / "road" / "data"
sys.path.insert(0, str(ROOT / "cx" / "pipeline"))
