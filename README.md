# Turtle Voxel

Guide a green sea turtle through a voxel coral reef. Swim into jellyfish
to eat them, or press Space to take a bite from a little further away.
Steer through the golden hoops to score.

[Play in your browser](https://turtle.alexellis.io/)

## Run locally

You'll need Git, Python 3, and a browser with WebGL 2 support. Three.js
is included in the repository, so there's nothing to build.

```sh
git clone https://github.com/alexellis/turtle-voxel.git
cd turtle-voxel
python3 -m http.server 8001 --bind 127.0.0.1
```

Open [http://127.0.0.1:8001/](http://127.0.0.1:8001/) in your browser.
Press `Ctrl+C` in the terminal to stop the server.

## Controls

The turtle swims on its own until you press a movement key. Click anywhere
to enable sound.

| Control | Action |
| --- | --- |
| W / S | Swim forwards / backwards |
| A / D | Turn left / right |
| Q / E | Rise / dive |
| Shift | Boost |
| Space | Bite |
| T | Let the turtle swim on its own |
| Drag | Look around |
| Scroll | Zoom in or out |
| Shift + scroll | Adjust the camera's focus height while watching the turtle |
| R | Reset the camera |
| P | Pause or resume |
| H | Show or hide the controls and scores |
| M | Mute or unmute |
