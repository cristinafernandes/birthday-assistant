import subprocess
import sys

from py_vapid import Vapid02


def test_the_keys_go_on_their_own_lines_even_after_a_line_without_a_break(tmp_path):
    env = tmp_path / ".env"
    env.write_text("APP_PASSCODE=secret")  # no line break at the end

    with env.open("a") as file:
        subprocess.run([sys.executable, "-m", "app.vapid"], stdout=file, check=True)

    lines = env.read_text().splitlines()
    assert lines[0] == "APP_PASSCODE=secret"
    private = next(line for line in lines if line.startswith("VAPID_PRIVATE_KEY="))
    public = next(line for line in lines if line.startswith("VAPID_PUBLIC_KEY="))
    key = Vapid02.from_string(private.split("=", 1)[1])
    assert key.public_key is not None and len(public.split("=", 1)[1]) == 87
