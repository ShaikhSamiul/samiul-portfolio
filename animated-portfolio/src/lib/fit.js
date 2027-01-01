// Which parts fit together. The same five questions a shop assistant would ask.

/** Room for power peaks: a quarter more than the parts use, rounded up to the next 50 watts. */
export function wattsNeeded(build) {
  const parts = (build.processor?.watts ?? 0) + (build.graphics?.watts ?? 0) + 100;
  return Math.ceil((parts * 1.25) / 50) * 50;
}

/** Looks at the chosen parts and returns one short sentence for each part that does not fit. */
export function checkBuild(build) {
  const { cabinet, motherboard, processor, memory, cooler, graphics, power } = build;
  const problems = {};
  if (motherboard && processor && processor.socket !== motherboard.socket) {
    problems.processor = `This processor needs an ${processor.socket} board. The board you chose has an ${motherboard.socket} socket.`;
  }
  if (motherboard && memory && memory.type !== motherboard.memory) {
    problems.memory = `This board takes ${motherboard.memory} memory. ${memory.type} has its notch in another place, so it won't go in.`;
  }
  if (cooler && processor && !problems.processor && !cooler.sockets.includes(processor.socket)) {
    problems.cooler = `This cooler has no bracket for ${processor.socket}.`;
  }
  if (cabinet && graphics && graphics.length > cabinet.cardLength) {
    problems.graphics = `This card is ${graphics.length} mm long. The cabinet has room for ${cabinet.cardLength} mm.`;
  }
  if (power && power.watts < wattsNeeded(build)) {
    problems.power = `These parts need a ${wattsNeeded(build)} watt supply. This one gives ${power.watts}.`;
  }
  return problems;
}
