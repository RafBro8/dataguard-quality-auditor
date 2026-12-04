"""python -m dataguard: the same as the dataguard command.

Useful where a security policy blocks the dataguard.exe that pip writes,
since python itself is allowed to run. The website's database command uses it.
"""

from dataguard.cli import main

raise SystemExit(main())
