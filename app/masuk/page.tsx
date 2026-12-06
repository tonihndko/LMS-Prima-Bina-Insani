import { redirect } from "next/navigation";
import { AuthCard, AuthHero } from "@/components/auth-fuse-login";
import { Brand } from "@/components/brand";
import { getViewer } from "@/lib/access";
import { login, quickLogin } from "@/app/actions";
import styles from "./login.module.css";

export const metadata = { title: "Masuk" };

export default async function LoginPage() {
  if (await getViewer()) redirect("/");

  return (
    <main id="konten" className={styles.layout}>
      <section className={styles.body} aria-labelledby="login-title">
        <header className={styles.brand}>
          <Brand href="/masuk" />
          <span>Learning Management System</span>
        </header>
        <div className={styles.content}>
          <AuthCard action={login} />
          {process.env.NODE_ENV === "development" && (
            <form action={quickLogin} className={styles.quick} aria-label="Login cepat untuk pengujian">
              <span>Login cepat (hanya mode pengembangan)</span>
              <div>
                <button className="button secondary compact" name="role" value="admin">Admin</button>
                <button className="button secondary compact" name="role" value="teacher">Pengajar</button>
                <button className="button secondary compact" name="role" value="student">Peserta</button>
              </div>
            </form>
          )}
        </div>
        <p className={styles.support}>Butuh akun? Hubungi admin kelas.</p>
      </section>
      <AuthHero />
    </main>
  );
}
