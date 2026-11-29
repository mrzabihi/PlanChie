import { LoginForm } from "./login-form";

export const metadata = { title: "ورود" };

export default function LoginPage() {
  return (
    <div className="container" style={{ maxWidth: 420 }}>
      <h1>ورود به پلن چیه؟</h1>
      <p className="muted">با شمارهٔ موبایل یا ایمیل وارد شو. بدون رمز عبور.</p>
      <LoginForm />
    </div>
  );
}
