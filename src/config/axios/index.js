import { logout } from "@modules/auth/slices";
import axios from "axios";
import { store } from "@app/store";
const getDynamicBaseUrl = () => {
  if (typeof window !== "undefined" && window.location.hostname) {
    const host = window.location.hostname.toLowerCase();
    if (host === "nvqs2027.hexfault.dev" || host === "www.nvqs2027.hexfault.dev") {
      return "https://nvqs2027-api.hexfault.dev/";
    }
    if (host.endsWith(".hexfault.dev")) {
      const sub = host.replace(/^www\./, "").replace(/\.hexfault\.dev$/, "");
      return `https://${sub.endsWith("-api") ? sub : `${sub}-api`}.hexfault.dev/`;
    }
  }
  if (
    import.meta.env.VITE_BE_URL &&
    !import.meta.env.VITE_BE_URL.includes("localhost")
  ) {
    return import.meta.env.VITE_BE_URL.endsWith("/")
      ? import.meta.env.VITE_BE_URL
      : `${import.meta.env.VITE_BE_URL}/`;
  }
  if (typeof window !== "undefined" && window.location.hostname) {
    return `${window.location.protocol}//${window.location.hostname}:4003/`;
  }
  return "http://localhost:4003/";
};
let BASE_URL = getDynamicBaseUrl();
let BASE_URL_LOGS = BASE_URL;
let BASE_URL_EMBED = "http://localhost:8000/";
let BASE_URL_WS = "http://localhost:5000/";
let BASE_URL_JS_EMBED = "http://localhost:5000/";
let BASE_URL_SSO = "http://auth.168-work.space/";
let API_IMGBB_KEY = "ef456e4869f97e66128f272ec46b4d34";
let BASE_URL_UPLOAD = "fff";
export {
  BASE_URL,
  BASE_URL_WS,
  BASE_URL_EMBED,
  BASE_URL_JS_EMBED,
  API_IMGBB_KEY,
  BASE_URL_UPLOAD,
  BASE_URL_SSO,
};
axios.defaults.baseURL = `${BASE_URL}v1/api`;
// axios.defaults.withCredentials = true;
export const axiosExternal = axios.create({});
export const axiosLogs = axios.create({ baseURL: `${BASE_URL_LOGS}v1/api` });
export const configAxios = () => {
  axios.interceptors.request.use(
    (config) => {
      const dynamicBase = `${getDynamicBaseUrl()}v1/api`;
      if (!config.baseURL || config.baseURL.includes(":4003")) {
        config.baseURL = dynamicBase;
      }
      if (!config.headers.Authorization) {
        const token = store.getState().auth?.token;
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      }

      return config;
    },
    (error) => Promise.reject(error),
  );
  axios.interceptors.response.use(
    (response) => {
      return response;
    },
    async (error) => {
      const originalConfig = error.config;
      const url = originalConfig?.url;
      console.log({ url });

      if (error.response && url !== "/auth/refresh" && url !== "/auth/login") {
        //@ts-ignore
        if (error.response.status === 401) {
          //@ts-ignore
          try {
            // sessionStorage.setItem("currentPath", window.location.pathname);
            store.dispatch(logout());

            // const { data } = await refresh_token();
            // const userInfo = JSON.parse(Cookies.get("userInfo"));
            // const access_token = data?.access_token;
            // store.dispatch(updateToken({ access_token }));
            // originalConfig.headers["Authorization"] = `Bearer ${access_token}`;
            // return axios(originalConfig);
          } catch (_error) {
            return Promise.reject(_error);
          }
        }
      }

      return Promise.reject(error);
    },
  );
};
