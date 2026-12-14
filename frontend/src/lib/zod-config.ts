import { z } from "zod"

// O zod 4 testa `new Function("")` para ligar um atalho de validação. Com a
// CSP do vercel.json (sem 'unsafe-eval'), o teste falha sem estrago, mas o
// navegador registra uma violação a cada abertura do app. Desligar o atalho
// evita esse falso alarme: a validação é a mesma, só um pouco mais lenta.
//
// Precisa ser o primeiro import do main.tsx, antes dos schemas serem criados.
z.config({ jitless: true })
