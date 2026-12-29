"""Checks the scattering model. Needs no downloaded data."""
import sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).parent.parent / "pipeline"))
from haze import B, f, tau

def test_falloff_is_close_to_walkers_law():
    a, b = f(np.array([10.0, 40.0]), B)
    assert -2.9 < np.log(b / a) / np.log(4) < -2.2  # Walker measured -2.5

def test_haze_brightens_near_and_dims_far():
    d = np.array([1.0, 80.0])
    near, far = f(d, 10) / f(d, B)
    assert near > 1 > far

def test_clear_air_extinction():
    assert abs(1.086 * tau(B) - 0.33) < 0.03
