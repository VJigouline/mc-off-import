# Formats and support

mc-off-import reads OFF with its own reader, with no other dependencies.

## What is read

- OFF, COFF (vertex colours), NOFF (normals), STOFF (texture coordinates), 4OFF (homogeneous coordinates) and nOFF (other dimensions), and their combinations.
- Polygons of any size, fanned into triangles, with face colours.
- Files with vertices only, as points.
- Comments.

## Orientation and units

OFF has no units or up axis. The model is left as it is unless you pass `upAxis: 'z'` or `unitScale`.

## Limits

Binary OFF is not read. Faces with invalid vertex indices are left out with a warning.
