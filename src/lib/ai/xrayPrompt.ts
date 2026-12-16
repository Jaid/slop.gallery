/**
 * What an image model is asked to make of a work’s image for `?xray_engine=ai`: its X-ray as a robot’s scanners would see it, a grayscale map on pure black of two things alone, a wireframe over every surface of the scene, the floor’s too, the darker the less it matters or the farther it is, and the outlines of what notable things and beings hold inside, now and then with a funny but believable find. A Slop Gallery service asks its own models in the same words.
 * Jaid picked these words from the prompts he tried on the works with every model side by side. Nano Banana 3 answered 6 works asked like this in 9–11 s with outlines right where the pictures have theirs, crops letterboxed alike, floors gridded in perspective and finds like a pocket watch, a key and two flies in Dat Boi’s belly, as bright as the radiographs asked before (16.12.2026). Asked for those, lined up pixel for pixel with two or three witty finds inside, Nano Banana 3 kept the works’ proportions best of the models measured (15.12.2026).
 */
export const xrayPrompt = `Please output a grayscale map representing the input’s radiograph as seen through the eyes of a robot equipped with advanced environmental scanning technologies

background #000000

The white parts should be a combination of two ingredients, nothing else (so no text overlay or interface elements)

## wireframe

The entire world surface – floor included – is covered with wireframe

The less important or more distant, the darker the lines

## x-ray

The x-ray is outlines representing the inner of notable objects and beings, occasionally revealing unusual and funny but believable and coherent details

You can be creative to make it entertaining and surprising`
