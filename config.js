// ============================================================
//  CONFIGURAÇÃO — é só editar este arquivo
// ============================================================
export const CONFIG = {
  // Nome do bebê e o artigo ("o" para menino, "a" para menina)
  bebe: "Lorenzo",
  artigo: "o",

  // Como chamar o bebê no agradecimento ("pequeno", "pequena" ou "pequeno(a)")
  pequeno: "pequeno(a)",

  // Tempo máximo de vídeo e áudio, em segundos
  maxSegundos: 90,

  // Cole aqui os dados do seu app Web do Firebase
  // (Console do Firebase > Configurações do projeto > Seus apps > Config).
  // Enquanto apiKey estiver vazio, o site funciona em MODO DEMONSTRAÇÃO
  // (nada é enviado de verdade).
  firebase: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: ""
  }
};
