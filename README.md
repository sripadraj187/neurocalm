# NeuroCalm

NeuroCalm is a browser-based interview rehearsal. Five panelists in a 3D room ask one question each. Answer aloud, repeat any question, or pause before moving on. Room ambience and the wall clock are optional. The app does not use the microphone.

## Run locally

From the repository root, serve the `dist` directory:

```sh
python -m http.server 4181 --bind 127.0.0.1 --directory dist
```

Open [localhost:4181](http://localhost:4181) and select **Begin practice**. Drag the room to look around, or focus it and use the arrow keys.

## Phone and Cardboard

Open an HTTPS deployment on a phone with motion sensor support. Rotate to landscape, select **Enter Cardboard mode**, and allow motion access if prompted. Face forward and recenter before inserting the phone. Look down and hold to advance. Look up and hold to pause or resume.

Screen mode works without motion access. The stereo view and gaze controls have been tested with simulated motion input. Physical phones and viewers still need testing.

## Project files

- `dist/session.js` runs the interview, sound controls, and headset actions.
- `dist/room.js` builds the 3D scene and renders the two eye views.
- `dist/assets/` contains the room illustration and five spoken questions.
- `dist/vendor/` contains Three.js r180 and its license.

Deploy `dist` as a static site. No build step is required.
