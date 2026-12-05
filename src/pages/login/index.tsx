import { Button, Checkbox, useColorModeValue } from "@hope-ui/solid"
import {
  TbArrowRight,
  TbCloud,
  TbEye,
  TbEyeOff,
  TbFingerprint,
} from "solid-icons/tb"
import "./login.css"
import { createMemo, createSignal, Show, onMount, onCleanup } from "solid-js"
import { SwitchColorMode, SwitchLanguageWhite } from "~/components"
import { useFetch, useLoading, useT, useTitle, useRouter } from "~/hooks"
import {
  changeToken,
  r,
  notify,
  handleRespWithoutAuthAndNotify,
  base_path,
  handleResp,
  hashPwd,
} from "~/utils"
import { PResp, Resp } from "~/types"
import { createStorageSignal } from "@solid-primitives/storage"
import { getSetting, getSettingBool } from "~/store"
import { SSOLogin } from "./SSOLogin"
const supported = () =>
  !!globalThis.PublicKeyCredential?.parseRequestOptionsFromJSON

const Login = () => {
  const logos = getSetting("logo").split("\n")
  const logo = useColorModeValue(logos[0], logos.pop())
  const t = useT()
  const title = createMemo(() => {
    return `${t("login.login_to")} ${getSetting("site_title")}`
  })
  useTitle(title)
  const [showPassword, setShowPassword] = createSignal(false)
  const [failedLogo, setFailedLogo] = createSignal<string>()
  const [username, setUsername] = createSignal(
    localStorage.getItem("username") || "",
  )
  const [password, setPassword] = createSignal(
    localStorage.getItem("password") || "",
  )
  const [opt, setOpt] = createSignal("")
  const [useauthn, setuseauthn] = createSignal(false)
  const [remember, setRemember] = createStorageSignal("remember-pwd", "false")
  const [useLdap, setUseLdap] = createSignal(false)
  const [loading, data] = useLoading(
    async (): Promise<Resp<{ token: string }>> => {
      if (useLdap()) {
        return r.post("/auth/login/ldap", {
          username: username(),
          password: password(),
          otp_code: opt(),
        })
      } else {
        return r.post("/auth/login/hash", {
          username: username(),
          password: hashPwd(password()),
          otp_code: opt(),
        })
      }
    },
  )
  const [, postauthnlogin] = useFetch(
    (
      session: string,
      credentials: PublicKeyCredential,
      username: string,
      signal: AbortSignal | undefined,
    ): Promise<Resp<{ token: string }>> =>
      r.post(
        "/authn/webauthn_finish_login?username=" + username,
        JSON.stringify(credentials.toJSON()),
        {
          headers: {
            session: session,
          },
          signal,
        },
      ),
  )
  interface WebAuthnTemp {
    session: string
    options: { publicKey: PublicKeyCredentialRequestOptionsJSON }
  }
  const [, getauthntemp] = useFetch(
    (username, signal: AbortSignal | undefined): PResp<WebAuthnTemp> =>
      r.get("/authn/webauthn_begin_login?username=" + username, {
        signal,
      }),
  )
  const { searchParams, to } = useRouter()
  const isAuthnConditionalAvailable = async (): Promise<boolean> => {
    if (
      globalThis.PublicKeyCredential &&
      "isConditionalMediationAvailable" in PublicKeyCredential
    ) {
      return await PublicKeyCredential.isConditionalMediationAvailable()
    } else {
      return false
    }
  }
  const AuthnSignEnabled = getSettingBool("webauthn_login_enabled")
  const AuthnSwitch = async () => {
    setuseauthn(!useauthn())
  }
  let AuthnSignal: AbortController | null = null
  const AuthnLogin = async (conditional?: boolean) => {
    if (!supported()) {
      if (!conditional) {
        notify.error(t("users.webauthn_not_supported"))
      }
      return
    }
    if (conditional && !(await isAuthnConditionalAvailable())) {
      return
    }
    AuthnSignal?.abort()
    const controller = new AbortController()
    AuthnSignal = controller
    const username_login: string = conditional ? "" : username()
    if (!conditional && remember() === "true") {
      localStorage.setItem("username", username())
    } else {
      localStorage.removeItem("username")
    }
    const resp = await getauthntemp(username_login, controller.signal)
    handleResp(resp, async (data) => {
      try {
        const requestOptions: CredentialRequestOptions = {
          publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(
            data.options.publicKey,
          ),
          signal: controller.signal,
        }
        if (conditional) {
          requestOptions.mediation = "conditional"
        }
        const credentials = (await navigator.credentials.get(
          requestOptions,
        )) as PublicKeyCredential
        const resp = await postauthnlogin(
          data.session,
          credentials,
          username_login,
          controller.signal,
        )
        handleRespWithoutAuthAndNotify(
          resp,
          (data) => {
            notify.success(t("login.success"))
            changeToken(data.token)
            to(
              decodeURIComponent(searchParams.redirect || base_path || "/"),
              true,
            )
          },
          (msg) => {
            notify.error(msg)
          },
        )
      } catch (error: unknown) {
        if (error instanceof Error && error.name != "AbortError")
          notify.error(error.message)
      }
    })
  }
  const AuthnCleanUpHandler = () => AuthnSignal?.abort()
  onMount(() => {
    if (AuthnSignEnabled) {
      window.addEventListener("beforeunload", AuthnCleanUpHandler)
      AuthnLogin(true)
    }
  })
  onCleanup(() => {
    AuthnSignal?.abort()
    window.removeEventListener("beforeunload", AuthnCleanUpHandler)
  })

  const Login = async () => {
    if (loading()) return

    if (!useauthn()) {
      if (remember() === "true") {
        localStorage.setItem("username", username())
        localStorage.setItem("password", password())
      } else {
        localStorage.removeItem("username")
        localStorage.removeItem("password")
      }
      const resp = await data()
      handleRespWithoutAuthAndNotify(
        resp,
        (data) => {
          notify.success(t("login.success"))
          changeToken(data.token)
          to(
            decodeURIComponent(searchParams.redirect || base_path || "/"),
            true,
          )
        },
        (msg, code) => {
          if (!needOpt() && code === 402) {
            setNeedOpt(true)
          } else {
            notify.error(msg)
          }
        },
      )
    } else {
      await AuthnLogin()
    }
  }
  const [needOpt, setNeedOpt] = createSignal(false)
  const ldapLoginEnabled = getSettingBool("ldap_login_enabled")
  const ldapLoginTips = getSetting("ldap_login_tips")
  if (ldapLoginEnabled) {
    setUseLdap(true)
  }

  return (
    <main class="login-page">
      <div class="login-art" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <div class="login-stack">
        <div class="login-brand" aria-hidden="true">
          <Show when={logo() && logo() !== failedLogo()} fallback={<TbCloud />}>
            <img src={logo()} alt="" onError={() => setFailedLogo(logo())} />
          </Show>
        </div>
        <section class="login-card" aria-labelledby="login-heading">
          <h1 id="login-heading">{title()}</h1>
          <form
            class="login-form"
            onSubmit={(event) => {
              event.preventDefault()
              void Login()
            }}
          >
            <Show
              when={!needOpt()}
              fallback={
                <label class="login-field">
                  <input
                    id="totp"
                    name="otp"
                    inputmode="numeric"
                    autocomplete="one-time-code"
                    placeholder=" "
                    value={opt()}
                    onInput={(e) => {
                      const code = e.currentTarget.value
                      setOpt(code)
                      if (/^\d{6}$/.test(code)) void Login()
                    }}
                  />
                  <span>{t("login.otp-tips")}</span>
                </label>
              }
            >
              <label class="login-field">
                <input
                  name="username"
                  autofocus
                  autocomplete={
                    AuthnSignEnabled ? "username webauthn" : "username"
                  }
                  placeholder=" "
                  value={username()}
                  onInput={(e) => setUsername(e.currentTarget.value)}
                />
                <span>{t("login.username-tips")}</span>
              </label>
              <Show when={!useauthn()}>
                <div class="login-password">
                  <label class="login-field">
                    <input
                      name="password"
                      autocomplete="current-password"
                      type={showPassword() ? "text" : "password"}
                      placeholder=" "
                      value={password()}
                      onInput={(e) => setPassword(e.currentTarget.value)}
                    />
                    <span>{t("login.password-tips")}</span>
                  </label>
                  <button
                    type="button"
                    class="login-icon"
                    aria-label={t("home.workspace.show_password")}
                    aria-pressed={showPassword()}
                    onClick={() => setShowPassword(!showPassword())}
                  >
                    {showPassword() ? <TbEyeOff /> : <TbEye />}
                  </button>
                </div>
              </Show>
              <Checkbox
                checked={remember() === "true"}
                onChange={(e) => setRemember(String(e.currentTarget.checked))}
              >
                {t("login.remember")}
              </Checkbox>
              <Show when={ldapLoginEnabled}>
                <Checkbox
                  checked={useLdap()}
                  onChange={(e) => setUseLdap(e.currentTarget.checked)}
                >
                  {ldapLoginTips}
                </Checkbox>
              </Show>
            </Show>
            <Button
              type="submit"
              class="login-submit"
              loading={loading()}
              leftIcon={
                <Show when={useauthn()} fallback={<TbArrowRight />}>
                  <TbFingerprint />
                </Show>
              }
            >
              {t("login.login")}
            </Button>
            <Show when={!needOpt() && AuthnSignEnabled}>
              <button
                class="login-secondary"
                type="button"
                aria-pressed={useauthn()}
                onClick={AuthnSwitch}
              >
                {t(
                  useauthn()
                    ? "home.workspace.password_login"
                    : "home.workspace.device_login",
                )}
              </button>
            </Show>
            <div class="login-actions">
              <button
                type="button"
                onClick={() => {
                  if (needOpt()) setOpt("")
                  else {
                    setUsername("")
                    setPassword("")
                  }
                }}
              >
                {t("login.clear")}
              </button>
              <button
                type="button"
                onClick={() => {
                  changeToken()
                  to(
                    decodeURIComponent(
                      searchParams.redirect || base_path || "/",
                    ),
                    true,
                  )
                }}
              >
                {t("login.use_guest")}
              </button>
            </div>
          </form>
        </section>
      </div>
      <footer class="login-footer">
        <a
          href="https://github.com/OpenListTeam/OpenList"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("home.footer.powered_by")}
        </a>
        <SwitchLanguageWhite />
        <SwitchColorMode />
        <SSOLogin />
      </footer>
    </main>
  )
}

export default Login
