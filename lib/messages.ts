import type { BloodGroup } from "@/lib/domain";
import { formatKarachiTime } from "@/lib/time";

export interface DonorMessageInput {
  firstName: string;
  bloodGroup: BloodGroup;
  hospitalName: string;
  neededBy: string;
  responseLink: string;
  language: "en" | "ur";
}

export function createDonorMessage(input: DonorMessageInput): string {
  if (input.language === "ur") {
    return `Assalam o Alaikum ${input.firstName}, ${input.bloodGroup} blood ki zaroorat hai ${input.hospitalName} mein, ${formatKarachiTime(input.neededBy)} tak. Kya aap donate kar sakte hain? Jawab dein: ${input.responseLink}`;
  }
  return `Assalam o Alaikum ${input.firstName}, ${input.bloodGroup} blood is needed at ${input.hospitalName} by ${formatKarachiTime(input.neededBy)}. Can you donate? Reply here: ${input.responseLink}`;
}

export function createNoLongerNeededMessage(
  firstName: string,
  language: "en" | "ur",
): string {
  return language === "ur"
    ? `Assalam o Alaikum ${firstName}, blood ki zaroorat poori ho gayi hai. Aap ke waqt aur madad ka bohat shukriya.`
    : `Assalam o Alaikum ${firstName}, the blood need has been filled. Thank you so much for your time and generosity.`;
}
