export type SignInMessage = {
  kind: "invitation" | "code";
  to: string;
  subject: string;
  text: string;
  html: string;
};
export interface SignInMailPort {
  send(message: SignInMessage): Promise<void>;
}
