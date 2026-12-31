const float = new DataView(new ArrayBuffer(8));

/**
 * Streaming hash state made of two 32-bit lanes.
 *
 * Nested values must be written into the same instance. Hashing them separately and
 * mixing the result would narrow the state at every level.
 */
export class Hasher {
  private a = 0xdeadbeef | 0;
  private b = 0x41c6ce57 | 0;

  /** Objects already written, by order of appearance. */
  readonly seen = new Map<object, number>();

  /** Writes a 32-bit integer. */
  int(value: number): void {
    // Multiplication only carries bits upwards, so the shifts bring the high bits back down
    this.a = Math.imul(this.a ^ value, 0x9e3779b1);
    this.a ^= this.a >>> 15;
    this.b = Math.imul(this.b ^ value, 0x5f356495);
    this.b ^= this.b >>> 13;
  }

  /** Writes all 64 bits, as bitwise operators would drop decimals and high bits. */
  float(value: number): void {
    float.setFloat64(0, value, true);
    this.int(float.getInt32(0, true));
    this.int(float.getInt32(4, true));
  }

  string(value: string): void {
    // Without the length, adjacent strings could shift characters between each other
    this.int(value.length);

    const tail = value.length - (value.length % 2);

    // Characters have 16 bits, so two of them fit in each write
    for (let i = 0; i < tail; i += 2) {
      this.int(value.charCodeAt(i) | (value.charCodeAt(i + 1) << 16));
    }

    if (tail < value.length) {
      this.int(value.charCodeAt(tail));
    }
  }

  bytes(buffer: ArrayBufferLike, offset: number, length: number): void {
    this.int(length);

    // DataView cannot be created over detached buffers, which always have no length
    if (length === 0) {
      return;
    }

    // Int32Array would be simpler but it requires aligned offsets
    const view = new DataView(buffer, offset, length);
    const tail = length - (length % 4);

    for (let i = 0; i < tail; i += 4) {
      this.int(view.getInt32(i, true));
    }

    for (let i = tail; i < length; i++) {
      this.int(view.getUint8(i));
    }
  }

  /** Returns a non-negative 53-bit integer, the largest that a number can safely hold. */
  digest(): number {
    let { a, b } = this;

    a = Math.imul(a ^ (a >>> 16), 0x85ebca6b) ^ Math.imul(b ^ (b >>> 13), 0xc2b2ae35);
    b = Math.imul(b ^ (b >>> 16), 0x85ebca6b) ^ Math.imul(a ^ (a >>> 13), 0xc2b2ae35);

    return (b & 0x1fffff) * 0x100000000 + (a >>> 0);
  }
}
