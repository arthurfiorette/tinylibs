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

  /** Objects already written, by order of appearance. Not needed by primitives. */
  seen?: Map<object, number>;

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
    float.setFloat64(0, value);
    this.int(float.getInt32(0));
    this.int(float.getInt32(4));
  }

  string(value: string): void {
    const length = value.length;
    let i = 1;

    // Without the length, adjacent strings could shift characters between each other
    this.int(length);

    // Characters have 16 bits, so two of them fit in each write
    for (; i < length; i += 2) {
      this.int(value.charCodeAt(i - 1) | (value.charCodeAt(i) << 16));
    }

    // Reading out of bounds in the loop would make it twice as slow
    if (i === length) {
      this.int(value.charCodeAt(i - 1));
    }
  }

  /** Receives a DataView because Int32Array requires aligned offsets. */
  bytes(view: DataView): void {
    const length = view.byteLength;
    let i = 0;

    this.int(length);

    for (; i + 4 <= length; i += 4) {
      this.int(view.getInt32(i));
    }

    for (; i < length; i++) {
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
