---
name: find-runaway-test-memory
description: "Name the test that OOM-kills a pytest suite (Linux), without taking the machine down again"
disable-model-invocation: true
---

# Find the runaway test

Use when a pytest suite (especially JAX/XLA on CPU) gets OOM-killed and the kernel log names a `python` process at 20-30+ GB but not the test.

## 1. Confirm it is one process, not many

```
journalctl -k --since today --no-pager | grep -E 'Out of memory|invoked oom-killer' | tail
free -m; df -h /tmp   # tmpfs /tmp is RAM; a full swap leaves no headroom
```
One victim at tens of GB with `tf_XLAEigen` as the invoker = one JAX computation. Many small victims = baseline pressure (Chrome, other sessions, tmpfs hoards); clear that first.

## 2. Probe plugin: log every test START (flushed) and cap the data segment

Write `/tmp/memwatch/memwatch.py`:
```python
import os, resource, sys, pytest
LOG = open(os.environ.get("MEMWATCH_LOG", "/tmp/memwatch/run.log"), "a", buffering=1)
CAP = int(os.environ.get("MEMWATCH_CAP_GIB", "20")) << 30
resource.setrlimit(resource.RLIMIT_DATA, (CAP, CAP))
def _peak(): return resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024
@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_protocol(item, nextitem):
    before = _peak(); LOG.write(f"START {item.nodeid} peak={before:.0f}\n"); yield
    after = _peak(); LOG.write(f"END   {item.nodeid} peak={after:.0f}\n")
    if after - before > 1024: LOG.write(f"MEMWATCH {item.nodeid} {before:.0f}->{after:.0f} MiB\n")
```
Run serially, one process, with the cap as the safety net (a failed allocation aborts the worker with exit 134 instead of OOM-killing the host):
```
PYTHONPATH=/tmp/memwatch python -m pytest tests -p no:xdist -p memwatch -q > /tmp/memwatch/pytest.out 2>&1
grep START /tmp/memwatch/run.log | tail -1     # the culprit if the run died
grep MEMWATCH /tmp/memwatch/run.log            # tests that grew the peak by >1 GiB
grep '^END' /tmp/memwatch/run.log | sed 's/.*peak=//' | sort -n | tail -1   # suite peak
```
`ru_maxrss` only rises, so END peaks give the running maximum; a hookwrapper that never returns cannot log, which is why START is written first and flushed.

## 3. Fix the test, not the limit

The usual cause is a test that builds a production-default model (real resolution, real vocabulary, real per-layer embedding tables) to check plumbing. Keep the behaviour under test on a tiny config and record the new peak. Do not leave `RLIMIT` caps or worker-count limits in the repo.
