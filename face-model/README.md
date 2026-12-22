# Face model

The faces are saved in versions, so they never have to be made again from the start.

- `versions/v1`, `v2`, …: complete copies of the head model, face shapes, looks and the code that draws them
- `measurements.json`: face shapes measured from public photos. The photos themselves are not kept here
- `scripts/`: the Python scripts that built the head from MakeHuman (CC0) and measured the photos, kept for reference. They expect a working folder with the MakeHuman files and photos

```
node face-model/version.mjs list
node face-model/version.mjs save "what changed"
node face-model/version.mjs use 1
```

`use` refuses to run if the faces in the game haven't been saved. Nothing in this folder is sent to people who play the game.
