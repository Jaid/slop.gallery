/**
 * What an image model is asked to make of a work’s image for `?xray_engine=ai`: its X-ray, a grayscale radiograph lined up with the picture, with two or three witty finds inside that fit what it shows. A Slop Gallery service asks its own models in the same words.
 * Nano Banana 3 answered 16 works asked like this with radiographs that keep their figures’ proportions and outlines, with finds like Magritte’s apple and a pocket watch in a bowler hat or the coins and keys crungus swallowed, in 8–12 s, where Muse Image redrew anatomy its own way, like a slimmer puppy or a skull far smaller than the face over it. Asked for pure black, Nano Banana 3 left half as much gray in the air (15.12.2026).
 */
export const xrayPrompt = `Turn this picture into its X-ray: the radiograph you would get by X-raying exactly this scene. Line it up with the picture: the same framing, with every person, creature and object exactly where, as large as and posed as it is in the picture, its outline matching, so the X-ray can be laid over the picture pixel for pixel.

Show what lies inside everything: the skeletons of people, animals and creatures, the inner workings of machines and gadgets, the contents of bags, pockets, bellies and boxes. Be creative and funny about what turns up inside – hide two or three witty surprises that fit the subject and its story, the kind a curator would chuckle at, big enough to spot – but keep the whole X-ray coherent and plausible, true to the anatomy and build of what the picture shows.

Render it like a real radiograph in grayscale: bone, metal and other dense things glow bright white, soft tissue, fabric and wood are faint translucent grays, and air and empty space stay pure black (#000000). No color, no text, labels or markers, no border or film edge.`
