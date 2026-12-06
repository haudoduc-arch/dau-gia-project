/**
 * Firebase chỉ xác thực quyền dùng email; đăng nhập chính và quyền đấu giá vẫn do BE quản lý.
 * Cấu hình Web là thông tin công khai; module chỉ tải khi người dùng thao tác xác thực.
 */
import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  setPersistence,
  inMemoryPersistence,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  reload,
  signOut,
  applyActionCode,
} from "firebase/auth";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBdaTFY1rrv8shk-FseuHR1M7r4U8xhRuQ",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "do-an-dau-gia.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "do-an-dau-gia",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:330531411444:web:bae22ffb4dc3043c3ed5a1",
};
const app =
  getApps().find((app) => app.name === "email-verification") ||
  initializeApp(config, "email-verification");
const auth = getAuth(app);
const ready = setPersistence(auth, inMemoryPersistence);

/** Nối lại Firebase bằng mật khẩu đã được BE kiểm; không tự nhập tài khoản Google theo email trùng. */
async function account(email, password, projectId, create = false) {
  await ready;
  if (projectId !== config.projectId)
    throw Error("Cấu hình xác thực email của giao diện và máy chủ chưa khớp.");
  if (auth.currentUser?.email?.toLowerCase() === email.toLowerCase()) return auth.currentUser;
  if (!password) throw Error("Nhập mật khẩu hiện tại để nối lại phiên xác thực email.");
  if (auth.currentUser) await signOut(auth);
  if (create) {
    try {
      return (await createUserWithEmailAndPassword(auth, email, password)).user;
    } catch (e) {
      if (e.code !== "auth/email-already-in-use") throw e;
    }
  }
  try {
    return (await signInWithEmailAndPassword(auth, email, password)).user;
  } catch (error) {
    // Xóa user trong PostgreSQL không xóa Firebase; đăng ký lại có thể dùng mật khẩu khác.
    // Chỉ link email khôi phục mới được đồng bộ hai mật khẩu, không bỏ qua xác thực email.
    if (["auth/invalid-credential", "auth/wrong-password"].includes(error.code))
      throw Object.assign(
        new Error(
          "Không đăng nhập được dịch vụ xác thực email. Nếu đã từng dùng email này trước đây, hãy chọn Quên mật khẩu, mở link trong thư và đặt mật khẩu mới để đồng bộ tài khoản, rồi đăng nhập lại.",
        ),
        { code: "EMAIL_IDENTITY_RECOVERY_REQUIRED" },
      );
    throw error;
  }
}

export async function verificationToken({ email, password, projectId, create = false }) {
  const user = await account(email, password, projectId, create);
  await reload(user);
  return user.getIdToken(true);
}

/** Thư dùng trang xử lý link có sẵn của Firebase; chỉ gọi khi người dùng bấm gửi. */
export async function sendVerificationEmail({
  email,
  password,
  projectId,
  returnPath = "/profile?tab=account",
}) {
  const user = await account(email, password, projectId);
  auth.languageCode = "vi";
  if (!user.emailVerified)
    await sendEmailVerification(user, {
      url: window.location.origin + returnPath,
      handleCodeInApp: false,
    });
  return { alreadyVerified: user.emailVerified };
}

export async function clearVerificationSession() {
  await ready;
  await signOut(auth);
}

/** Hỗ trợ link verifyEmail khi Firebase dùng chung action URL với trang khôi phục. */
export async function applyVerificationLink(oobCode) {
  await ready;
  await applyActionCode(auth, oobCode);
}
