import Link from "next/link";
import Image from "next/image";
import { AppLink } from "./app-link";

/**
 * Landing footer. Internal links stay on the landing site; account / app
 * links go to the app surface in a new tab.
 */
export function MarketingFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div className="site-footer__brand">
          <Link href="/" className="brand" aria-label="پلن‌چیه؟ — خانه">
            <Image src="/brand/logo-mark.png" alt="" width={20} height={32} className="brand__mark" />
            <Image src="/brand/logo-mark-night.png" alt="" width={20} height={32} className="brand__mark brand__mark--night" />
            <span className="brand__name">پلن‌چیه؟</span>
          </Link>
          <p className="subtle site-footer__tagline">
            از یه کاری کنیم، یه پلن واقعی. کشف تجربه‌ها و ساختن پلن با هم — بدون داده‌ی ساختگی.
          </p>
        </div>

        <nav className="site-footer__cols" aria-label="ناوبری پاورقی">
          <div className="site-footer__col">
            <h2 className="site-footer__col-title">کشف</h2>
            <ul>
              <li>
                <Link href="/magazine">مجله</Link>
              </li>
              <li>
                <AppLink path="/discover" showExternalHint={false}>
                  همه تجربه‌ها
                </AppLink>
              </li>
              <li>
                <AppLink path="/discover?world=%D8%A2%D8%B1%D8%A7%D9%85%D8%B4" showExternalHint={false}>
                  آرامش
                </AppLink>
              </li>
              <li>
                <AppLink path="/discover?world=%D9%85%D8%A7%D8%AC%D8%B1%D8%A7%D8%AC%D9%88%DB%8C%DB%8C" showExternalHint={false}>
                  ماجراجویی
                </AppLink>
              </li>
              <li>
                <AppLink path="/discover?world=%D8%B4%D8%A8%D8%A7%D9%86%D9%87" showExternalHint={false}>
                  شبانه
                </AppLink>
              </li>
            </ul>
          </div>

          <div className="site-footer__col">
            <h2 className="site-footer__col-title">پلن‌چیه؟</h2>
            <ul>
              <li>
                <Link href="/#plan">چطور کار می‌کند</Link>
              </li>
              <li>
                <Link href="/#trust">اعتماد و کیفیت</Link>
              </li>
              <li>
                <Link href="/#faq">پرسش‌های پرتکرار</Link>
              </li>
              <li>
                <AppLink path="/plans/new" showExternalHint={false}>
                  ساخت پلن
                </AppLink>
              </li>
            </ul>
          </div>

          <div className="site-footer__col">
            <h2 className="site-footer__col-title">حساب</h2>
            <ul>
              <li>
                <AppLink path="/auth" showExternalHint={false}>
                  ورود
                </AppLink>
              </li>
              <li>
                <AppLink path="/profile" showExternalHint={false}>
                  پروفایل
                </AppLink>
              </li>
              <li>
                <AppLink path="/plans" showExternalHint={false}>
                  پلن‌های من
                </AppLink>
              </li>
            </ul>
          </div>
        </nav>
      </div>

      <div className="container site-footer__bottom">
        <span className="subtle">© پلن‌چیه؟</span>
        <span className="subtle">از یه فکر کوچیک، یه پلن واقعی</span>
      </div>
    </footer>
  );
}
