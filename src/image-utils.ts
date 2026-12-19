import {
    type read_image_size as Iread_image_size,
    type ImageSize,
} from './wasm-big-image.d.ts'



/** Read the image size of JPG, TIFF or PNG files without loading the full file */
// export async function read_image_size(x:Blob): Promise<util.ImageSize|Error> {
export const read_image_size:typeof Iread_image_size =  async (x:Blob) => {
    if(await is_jpg_file(x))
        return get_jpg_size(x)

    if(await is_tiff_file(x))
        return get_tiff_size(x)
    
    if(await is_png_file(x))
        return get_png_size(x)

    return new Error('Could not get image size: unknown file type')
}





async function read_buffer_from_blob(
    blob :  Blob, 
    start?: number, 
    end?:   number
): Promise<ArrayBuffer|Error> {
    try {
        return await blob.slice(start, end).arrayBuffer()
    } catch (error) {
        return error as Error
    }
}



/** Maximum safe 'number' */
const MAX_SAFE_INTEGER = 9007199254740991;

async function read_uint_from_blob(
    x:      Blob, 
    offset: number, 
    length: 1|2|4|8, 
    endian: 'little'|'big'
): Promise<number|Error> {
    x = x.slice(offset, offset+length)
    if(x.size < length)
        return new Error('Unexpected EOF')
    
    const buffer:ArrayBuffer|Error = await read_buffer_from_blob(x, 0, length)
    if(buffer instanceof Error)
        return buffer as Error

    const view = new DataView(buffer)  
    if(length == 1)
        return view.getUint8(0)
    else if(length == 2)
        return view.getUint16(0, endian == 'little')
    else if(length == 4)
        return view.getUint32(0, endian == 'little')
    else if(length == 8){
        const as_bigint:bigint = view.getBigUint64(0, endian == 'little')
        if(as_bigint > MAX_SAFE_INTEGER)
            return new Error('Number too large')
        return Number(as_bigint);
    }
    else return new Error('Invalid byte length')
}


export async function is_jpg_file(x:Blob): Promise<boolean> {
    const buffer: ArrayBuffer|Error = await read_buffer_from_blob(x, 0, 2)
    if(buffer instanceof Error)
        return false

    const signature = new Uint8Array(buffer)
    if(signature.length < 2)
        return false;
    
    const is_jpg:boolean = (signature[0] == 0xff) && (signature[1] == 0xd8)
    return is_jpg;
}


/** Read the image size from a jpg blob/file without reading the full file */
export async function get_jpg_size(blob: Blob): Promise<ImageSize|Error>{
    if(! (await is_jpg_file(blob)) )
        return new Error("Not a valid JPEG file")

    let offset:number = 2;
    while (offset < blob.size) {
        const marker:number|Error = 
            await read_uint_from_blob(blob, offset, 1, 'big');
        if (marker !== 0xff) {
            return new Error("Invalid JPEG format");
        }

        const markerType:number|Error = 
            await read_uint_from_blob(blob, offset+1, 1, 'big');
        if(markerType instanceof Error)
            return markerType as Error;
        
        if (markerType === 0xc0 || markerType === 0xc2) {
            const height:number|Error = 
                await read_uint_from_blob(blob, offset+5, 2, 'big');
            if(height instanceof Error)
                return height as Error;
            
            const width:number|Error = 
                await read_uint_from_blob(blob, offset+7, 2, 'big');
            if(width instanceof Error)
                return width as Error;
            
            return {width, height};
        } else {
            const length:number|Error = 
                await read_uint_from_blob(blob, offset+2, 2, 'big');
            if(length instanceof Error)
                return length as Error;
            
            offset += length + 2; // Move to the next segment
        }
    }
    return new Error("No valid size found");
}





/** Check if blob/file is a png file without reading the full file */
export async function is_png_file(blob:Blob): Promise<boolean> {
    const headerblob:Blob = blob.slice(0, 8);
  
    try {
        const buffer:ArrayBuffer = await headerblob.arrayBuffer();
        if (buffer.byteLength !== 8) {
            return false;
        }
  
        const view = new DataView(buffer);
        // PNG signature: 89 50 4E 47 0D 0A 1A 0A
        const expected_signature:number[] = 
            [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
  
        for (let i:number = 0; i < expected_signature.length; i++) {
            if (view.getUint8(i) !== expected_signature[i]) {
                return false;
            }
        }
        return true;
    } catch (_error) {
        return false;
    }
}


/** Read the image size from a png blob/file without reading the full file */
export async function get_png_size(blob: Blob): Promise<ImageSize|Error>{
    // Check PNG signature
    const valid_png:boolean = await is_png_file(blob)
    if (!valid_png)
        return new Error("Not a valid PNG file");
    
    let offset:number = 8;
    try {
        while (true) {
            const lengthslice:Blob = blob.slice(offset, offset + 4);
            const lengthbuffer:ArrayBuffer = await lengthslice.arrayBuffer();
            if(lengthbuffer.byteLength < 4)
                return new Error('Unexpected EOF');
            const length:number = new DataView(lengthbuffer).getUint32(0, false);
            offset += 4;
    
            const chunktypeslice:Blob = blob.slice(offset, offset + 4);
            const chunktypebuffer:ArrayBuffer = await chunktypeslice.arrayBuffer();
            const chunktype:string = 
                String.fromCharCode(...new Uint8Array(chunktypebuffer));
    
            if (chunktype === 'IHDR') {
                const widthslice:Blob = blob.slice(offset + 4, offset + 8);
                const widthbuffer:ArrayBuffer = await widthslice.arrayBuffer();
                if(widthbuffer.byteLength < 4)
                    return new Error('Unexpected EOF');
                const width:number = new DataView(widthbuffer).getUint32(0, false);
    
                const heightslice:Blob = blob.slice(offset + 8, offset + 12);
                const heightbuffer:ArrayBuffer = await heightslice.arrayBuffer();
                if(heightbuffer.byteLength < 4)
                    return new Error('Unexpected EOF');
                const height:number = new DataView(heightbuffer).getUint32(0, false)
    
                return {width, height};
            } else {
                // Skip the chunk data and CRC
                offset += length + 12; // 4 bytes for length, 4 for type, 4 for CRC
            }
        }
    } catch (error) {
        return error as Error
    }
}




export async function is_tiff_file(x:Blob): Promise<boolean> {
    const tifftype: TiffType|Error = await get_tiff_type(x)
    return !(tifftype instanceof Error)
}

export async function is_bigtiff(x:Blob): Promise<boolean> {
    const tifftype: TiffType|Error = await get_tiff_type(x)
    if(tifftype instanceof Error)
        return false;
    //else
    return tifftype.bigtiff;
}

export type TiffType = {
    endian: 'little'|'big';
    bigtiff: boolean;
}

export async function get_tiff_type(x:Blob): Promise<TiffType|Error> {
    const buffer: ArrayBuffer|Error = await read_buffer_from_blob(x, 0, 4)
    if(buffer instanceof Error)
        return buffer as Error

    const endianbytes:Uint8Array = new Uint8Array(buffer.slice(0,2))
    if(endianbytes.byteLength < 2)
        return new Error('Unexpected EOF');
    
    let endian:'little'|'big';
    if(endianbytes[0] == 0x49 && endianbytes[1] == 0x49)
        endian = 'little';
    else if(endianbytes[0] == 0x4D && endianbytes[1] == 0x4D)
        endian = 'big';
    else
        return new Error('Invalid TIFF')
    
    const versionview = new DataView(buffer.slice(2,4))
    if(versionview.byteLength < 2)
        return new Error('Unexpected EOF')
    
    const version:number = versionview.getUint16(0, endian == 'little')
    let bigtiff:boolean;
    if(version == 42)
        bigtiff = false;
    else if(version == 43)
        bigtiff = true;
    else
        return new Error('Invalid TIFF')
    
    return {endian, bigtiff}
}



export async function get_tiff_size(x:Blob): Promise<ImageSize|Error> {
    const tifftype: TiffType|Error = await get_tiff_type(x)
    if(tifftype instanceof Error)
        return tifftype as Error;
    
    // skip the first 4 bytes (signature)
    let off:number = 4;

    const little_end: boolean = (tifftype.endian == 'little')
    const bigtiff: boolean = tifftype.bigtiff;
    
    // Read the offset to the first IFD
    let ifd_offset: number;
    if(!bigtiff){
        const buffer: ArrayBuffer|Error = await read_buffer_from_blob(x, off, off+4)
        if(buffer instanceof Error)
            return buffer as Error
        const offsetview = new DataView(buffer)
        if(offsetview.byteLength < 4)
            return new Error('Unexpected EOF')
        
        ifd_offset = offsetview.getUint32(0, little_end)
    } else {
        // if it's BigTIFF, there should be an extra 4 bytes, offset is then 8
        const buffer: ArrayBuffer|Error = 
            await read_buffer_from_blob(x, off+4, off+12)
        if(buffer instanceof Error)
            return buffer as Error
        const offsetview = new DataView(buffer)
        if(offsetview.byteLength < 8)
            return new Error('Unexpected EOF')
        
        const ifd_offset_bigint:bigint = offsetview.getBigUint64(0, little_end)
        if(ifd_offset_bigint > MAX_SAFE_INTEGER)
            return new Error('File to large')
        ifd_offset = Number(ifd_offset_bigint);
    }

    off = ifd_offset;
    let len:1|2|4|8 = (bigtiff? 8 : 2)
    const num_entries:number|Error = 
        await read_uint_from_blob(x, off, len, tifftype.endian)
    if(num_entries instanceof Error)
        return num_entries as Error;
    
    off = off + len;
    
    let width:  number|undefined = undefined;
    let height: number|undefined = undefined;
    for(let i:number = 0; i < num_entries; i++) {
        const tag:number|Error = 
            await read_uint_from_blob(x, off,   2, tifftype.endian)
        if(tag instanceof Error)
            return tag as Error;
        
        // not used:
        // const field_type:number|Error = 
        //     await read_uint_from_blob(x, off+2, 2, tifftype.endian)
        len = (bigtiff? 8 : 4)
        const count:number|Error = 
            await read_uint_from_blob(x, off+4, len, tifftype.endian)
        if(count instanceof Error)
            return count as Error;
        const value_offset:number|Error = 
            await read_uint_from_blob(x, off+4+len, len, tifftype.endian)
        if(value_offset instanceof Error)
            return value_offset as Error;
        
        off = off + 4 + len + len;
        
        if(tag == 256){  // ImageWidth
            if(count == 1)
                width = value_offset;
            else
                return new Error(`Unexpected IFD count in tag ImageWidth: ${count}`)
        } else if (tag == 257){ // ImageLength
            if(count == 1)
                height = value_offset;
            else
                return new Error(`Unexpected IFD count in tag ImageLength: ${count}`)
        }

        if(width != undefined && height != undefined)
            break;
    }

    if(width == undefined || height == undefined)
        return new Error('Image size not found')
    
    return {width, height};
}
