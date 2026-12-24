import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"
import { validateRateLimitEnvironment } from "@/lib/config/rate-limit-environment.mjs"

validateRateLimitEnvironment()

// Rate Limiter para LOGIN: 5 intentos cada 60 segundos (1 minuto)
export const loginRateLimiter = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.fixedWindow(5, "60 s"),
  prefix: "@upstash/ratelimit/login",
  analytics: false,
})

// Rate Limiter para SIGNUP: 3 intentos cada hora
export const signupRateLimiter = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.fixedWindow(3, "3600 s"), // 3600s = 1 hora
  prefix: "@upstash/ratelimit/signup",
  analytics: false,
})

// Rate Limiter para pedir enlaces de RECUPERACIÓN: 3 cada hora
export const resetLinkRateLimiter = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.fixedWindow(3, "3600 s"),
  prefix: "@upstash/ratelimit/reset-link",
  analytics: false,
})

// Rate Limiter para CAMBIAR la contraseña con un enlace: 5 intentos cada minuto
export const resetPasswordRateLimiter = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.fixedWindow(5, "60 s"),
  prefix: "@upstash/ratelimit/reset-password",
  analytics: false,
})

// Rate Limiter para cada TOKEN personal: 120 peticiones cada minuto
export const personalTokenRateLimiter = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.fixedWindow(120, "60 s"),
  prefix: "@upstash/ratelimit/personal-token",
  analytics: false,
})
