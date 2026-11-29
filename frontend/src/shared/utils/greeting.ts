export function greetingForTime(timestamp: number, timeZone: string): string {
  let hour: number;
  try {
    hour =
      Number(
        new Intl.DateTimeFormat("en-US", {
          hour: "numeric",
          hour12: false,
          timeZone,
        }).format(timestamp),
      ) % 24;
  } catch {
    hour = new Date(timestamp).getHours();
  }
  return hour < 5
    ? "Good night"
    : hour < 12
      ? "Good morning"
      : hour < 17
        ? "Good afternoon"
        : hour < 21
          ? "Good evening"
          : "Good night";
}
