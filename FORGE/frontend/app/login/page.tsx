import LoginForm from "./login-form";

type LoginPageProps = {
  searchParams: Promise<{ registered?: string | string[] }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { registered } = await searchParams;
  return <LoginForm registered={registered === "1"} />;
}
