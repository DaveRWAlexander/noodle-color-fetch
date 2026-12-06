# Scene art: plan and prompt pack

Painted backgrounds and item art for Noodle's games, in the style of David's Noodle illustrations
(`app/assets/noodle-*.webp`). Nothing here is wired into the game yet: David reviews first.

## Layout rules (every scene)

Each scene comes in two shapes. The game crops to fill the screen, so keep anything important away from the edges.

| Version | Delivered size | Where the game puts things |
| --- | --- | --- |
| **Wide** (desktop, tablet sideways) | 1920 × 1080 | Top 20%: title and words. Left-centre third: Noodle sits on the floor. Right-centre third: 3–4 items at about two-thirds height. Bottom 12%: stars and Next button. |
| **Tall** (phone) | 1080 × 1920 | Top 22%: title and words. Middle: Noodle sits on the floor. Lower-middle band: a row of 3–4 items. Bottom 10%: stars and Next button. |

So each picture needs:

- **A calm, open floor area** in the middle and lower half (rug, lawn, tiles) where Noodle and the items stand. No furniture, toys or clutter there.
- **Interest at the sides and top**: furniture, windows, shelves, plants. That frames the play area.
- **A quiet upper wall/sky** behind the title, without busy patterns or text.
- **Slightly softer and lighter than the characters**, so black Noodle and bright items pop out.
- **No dog, no people, no words, no letters** in the background.

## Style anchor (paste at the start of every prompt)

> Cute children's cartoon illustration in the same style as the attached poodle picture: clean, confident dark brown outlines of even weight, soft flat colours with gentle cel shading and a light paper texture, warm cosy pastel palette (mint, butter yellow, peach, soft pink, sky blue, warm wood), friendly rounded shapes, modern kids' picture-book look for a preschool learning game. Eye-level view, gentle warm light. No people, no animals, no text, no letters, no logos.

Attach `noodle-sit.webp` (or the original Noodle art) as the style reference with each request.

## Scenes

Each scene: one prompt per shape. Append "Wide 16:9 landscape" or "Tall 9:16 portrait" plus the layout sentence.

**Wide layout sentence:** "Leave a large open, uncluttered floor area across the middle and lower-centre of the picture where a sitting dog and a few toys will be placed later; keep the upper-centre wall/sky calm and plain; put furniture and details at the far left and far right edges."

**Tall layout sentence:** "Leave a large open, uncluttered floor area filling the middle and lower half where a sitting dog and a row of toys will be placed later; keep the top quarter calm and plain; put details only along the left and right edges."

| id | Scene | Game it fits | Prompt body |
| --- | --- | --- | --- |
| `backyard` | Sunny backyard | Colour Ball Fetch | David's own backyard in summer, painted as an edit of his photos (not checked in): tan garage with a side door on the left, stepping stones curving to it, wooden fence, kids' playhouse, cream shed, a fenced vegetable garden on the right and a flower bed along the left fence. |
| `bedroom` | Noodle's bedroom | Shapes, colours | David's own nursery, painted as an edit of his photo (not checked in): dusty-blue panelled walls, a white crib against the back wall with a mobile over it, white curtains with blue sailboats at the window, a toy box, a shelf with a teddy and books, a round rug on a dark wood floor. |
| `livingroom` | Living room | Find the toy | David's own living room, painted as an edit of his photos (not checked in): Urbane Bronze walls, a stacked-stone chimney with a black wood stove and a cosy fire, pale tile hearth, a grey dog bed, a white wicker bassinet, an open doorway to a room with a sunny window, a gold three-cone floor lamp, a black leather lounge chair and ottoman, a royal-blue velvet sofa, a walnut coffee table, sheer white curtains and a blue and gold rug on a dark wood floor. |
| `kitchen` | Family kitchen | Food items | A warm family kitchen: buttercream cupboards with round knobs, a window over the sink with a potted herb, a fruit bowl and kettle at the side counters, a checkered tile floor, a low wooden table edge in the foreground. |
| `bathtime` | Bath time | Rubber ducks, colours | A cheerful bathroom: a white clawfoot tub with bubbles at one side, sky-blue tiles, a fluffy towel on a rail, a round mirror, a small plant, a soft bath mat on the floor. |
| `park` | Park picnic | Counting | A sunny park: rolling green hills, a winding path, a few round trees and flowers, a picnic blanket at the side, a duck pond in the distance, blue sky with clouds. |
| `bedtime` | Bedtime (closet) | Calm rounds, stars | A cosy bedroom at dusk: a bed with a patchwork quilt at one side, a round window showing a soft purple evening sky with stars and moon, a night-light, a fluffy round rug, warm lamp light. |

## Item art (choices the child taps)

Items are separate stickers placed on top of the scenes, so one set works in every room.

> [Style anchor]. A single [ITEM], centred, seen from the front, as a cute game sticker with a clean dark-brown outline and soft shading, on a plain solid pure white background with nothing else. Square image.

| Set | Items |
| --- | --- |
| Balls (backyard) | red, orange, yellow, green, blue, purple, pink ball with a white stripe like the one in Noodle's mouth |
| Toys (toy room, playroom) | teddy bear, toy car, rubber duck, building block, toy drum, kite, toy boat, spinning top |
| Food (kitchen) | red apple, banana, carrot, strawberry, slice of cheese, cookie, bunch of grapes, dog bone biscuit |
| Bath (bath time) | rubber duck in red, orange, yellow, green, blue, purple, pink |
| Park (counting) | flower, leaf, acorn, butterfly, pinecone |

The ball set reuses the ball in David's fetch picture, so colour, outline and shine match what Noodle carries.

## Processing

`python3 scripts/art/process_scenes.py` takes raw images from `art/scenes/raw/` (named `<id>-wide.*`, `<id>-tall.*`, `items/<set>-<item>.*`), crops them to 16:9 / 9:16 around the centre, resizes, saves WebP to `app/assets/scenes/`, cuts items out of their white background, and rewrites `app/assets/scenes/manifest.json`. `art/scenes/preview.html` shows every scene with Noodle and items placed where the game would put them, on a phone and a desktop frame.
