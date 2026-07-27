# Axis-convention verification

This file belongs to Step 2 of the movement-engine build. It intentionally
records empirical observations only; downstream biomechanics code must not
infer signs from an undocumented assumption.

## Harness

1. Start the camera.
2. Select a clearly visible landmark.
3. Stand still and capture the reference.
4. Move the landmark physically right, down, and toward the camera, returning
   to the reference pose between movements.
5. Record the sign of the largest stable delta for each movement in the table.
6. Repeat once on a desktop camera and once on the target phone.

The camera preview is mirrored with CSS. The raw MediaPipe coordinates are not
modified by that presentation transform.

## Findings

| Coordinate space | Physical movement | Axis tested | Observed sign |
|---|---|---:|---:|
| Image landmarks | right | x | pending device verification |
| Image landmarks | down | y | pending device verification |
| Image landmarks | toward camera | z | pending device verification |
| World landmarks | right | x | pending device verification |
| World landmarks | down | y | pending device verification |
| World landmarks | toward camera | z | pending device verification |

Do not replace `pending device verification` from documentation or memory.
Record the values produced by this exact app and model on the target devices.
