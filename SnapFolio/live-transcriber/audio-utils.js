export function resampleMono(samples, inputRate, outputRate) {
  if (!Number.isFinite(inputRate) || inputRate <= 0 ||
      !Number.isFinite(outputRate) || outputRate <= 0) {
    throw new RangeError("Input and output sample rates must be positive numbers.");
  }

  const outputLength = Math.floor((samples.length * outputRate) / inputRate);
  const output = new Float32Array(outputLength);
  const ratio = inputRate / outputRate;

  for (let index = 0; index < outputLength; index += 1) {
    const position = index * ratio;
    const leftIndex = Math.floor(position);
    const rightIndex = Math.min(leftIndex + 1, samples.length - 1);
    const fraction = position - leftIndex;
    output[index] =
      samples[leftIndex] * (1 - fraction) + samples[rightIndex] * fraction;
  }

  return output;
}
