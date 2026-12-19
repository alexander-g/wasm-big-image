import {
    is_bigtiff,
    is_png_file,
    get_jpg_size,
    get_png_size,
    get_tiff_size,
} from '../src/image-utils.ts'

// @deno-types="../src/wasm-big-image.d.ts"
import { read_image_size } from '../bundle/wasm-big-image.js'

import * as asserts from "asserts"




const IMAGE_ASSET0_JPG_PATH = 
    import.meta.resolve('./assets/jpeg0.jpg').replace('file://', '')

const IMAGE_ASSET1_BIGTIFF_PATH = 
    import.meta.resolve('./assets/bigtiff.tiff').replace('file://', '')

const IMAGE_ASSET2_TIFF_PATH = 
    import.meta.resolve('./assets/tiled0.tiff').replace('file://', '')

const IMAGE_ASSET3_PNG_PATH = 
    import.meta.resolve('./assets/png0.png').replace('file://', '')



Deno.test('is_bigtiff', async () => {
    const blob = new Blob([ Deno.readFileSync(IMAGE_ASSET1_BIGTIFF_PATH) ])
    const result = await is_bigtiff(blob)
    asserts.assert(result)

    const blob2 = new Blob([ Deno.readFileSync(IMAGE_ASSET2_TIFF_PATH) ])
    const result2 = await is_bigtiff(blob2)
    asserts.assertFalse(result2)
})

Deno.test('is_png_file', async () => {
    const blob = new Blob([ Deno.readFileSync(IMAGE_ASSET3_PNG_PATH) ])
    const result = await is_png_file(blob)
    asserts.assert(result)

    const blob2 = new Blob([ Deno.readFileSync(IMAGE_ASSET2_TIFF_PATH) ])
    const result2 = await is_png_file(blob2)
    asserts.assertFalse(result2)
})


Deno.test('get_jpg_size', async ()  => {
    const blob = new Blob([ Deno.readFileSync(IMAGE_ASSET0_JPG_PATH) ])
    const result = await get_jpg_size(blob)
    asserts.assertEquals(result, {width:444, height:777})

    const blob2 = new Blob([ Deno.readFileSync(IMAGE_ASSET3_PNG_PATH) ])
    const result2 = await get_jpg_size(blob2)
    asserts.assertInstanceOf(result2, Error)
})


Deno.test('get_png_size', async ()  => {
    const blob = new Blob([ Deno.readFileSync(IMAGE_ASSET3_PNG_PATH) ])
    const result = await get_png_size(blob)
    asserts.assertEquals(result, {width:555, height:888})

    const blob2 = new Blob([ Deno.readFileSync(IMAGE_ASSET0_JPG_PATH) ])
    const result2 = await get_png_size(blob2)
    asserts.assertInstanceOf(result2, Error)
})


Deno.test('get_tiff_size', async ()  => {
    const blob = new Blob([ Deno.readFileSync(IMAGE_ASSET2_TIFF_PATH) ])
    const result = await get_tiff_size(blob)
    asserts.assertEquals(result, {width:1000, height:800})

    const blob2 = new Blob([ Deno.readFileSync(IMAGE_ASSET1_BIGTIFF_PATH) ])
    const result2 = await get_tiff_size(blob2)
    asserts.assertEquals(result2, {width:44, height:55})

    const blob3 = new Blob([ Deno.readFileSync(IMAGE_ASSET0_JPG_PATH) ])
    const result3 = await get_tiff_size(blob3)
    asserts.assertInstanceOf(result3, Error)
})


Deno.test('read-size-via-bundle', async () => {
    for(const path of [
        IMAGE_ASSET0_JPG_PATH,
        IMAGE_ASSET1_BIGTIFF_PATH,
        IMAGE_ASSET2_TIFF_PATH,
        IMAGE_ASSET3_PNG_PATH
    ]) {
        const blob = new Blob([ Deno.readFileSync(path) ])
        const result = await read_image_size(blob)
        asserts.assertNotInstanceOf(result, Error)
    }
})
