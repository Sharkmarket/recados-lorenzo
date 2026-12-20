# Deixe seu recado para o nosso bebê

Site para os convidados do chá de bebê deixarem recados escritos, em vídeo (até 90 s), em áudio ou com foto. Tudo fica privado: só os papais veem.

## O que tem aqui

| Arquivo | Para quê |
|---|---|
| `index.html` + `app.js` | Página dos convidados (o QR code aponta para cá) |
| `admin.html` + `admin.js` | Sua página privada para ver, ouvir, baixar e excluir os recados |
| `placa.html` | Plaquinha com QR code para imprimir e colocar nas mesas |
| `config.js` | **O único arquivo que você precisa editar**: nome do bebê e dados do Firebase |
| `firebase.js` | Envio dos recados para o Firebase |
| `style.css` | Visual (cores, fontes) |
| `firestore.rules` / `storage.rules` | Regras de segurança para colar no Firebase |

Enquanto o `config.js` estiver sem os dados do Firebase, o site roda em **modo demonstração**: dá para testar tudo, mas nada é enviado.

## Como os recados são guardados

- **Firestore** (banco de dados): cada recado vira um registro com nome, parentesco, tipo, texto, data e o caminho do arquivo.
- **Storage** (arquivos): vídeos, áudios e fotos ficam na pasta `recados/`, com o mesmo código do registro.
- **Regras de segurança:** convidados só conseguem *enviar*. Ler, baixar e apagar, só a sua conta.

---

## Passo a passo

### 1. Criar o projeto no Firebase
1. Acesse https://console.firebase.google.com e clique em **Criar projeto** (ex.: `recados-lorenzo`). O Google Analytics pode ficar desligado.
2. **Plano Blaze:** o Firebase hoje exige o plano Blaze para usar o Storage (onde ficam vídeos e fotos). Ele tem uma cota gratuita que um chá de bebê dificilmente passa, mas pede um cartão.
   - Em **Faturamento**, crie um **alerta de orçamento** de R$ 10, assim você recebe um e-mail se algo sair do esperado.

### 2. Banco de dados (Firestore)
1. Menu **Firestore Database → Criar banco de dados**.
2. Local: pode ser `southamerica-east1 (São Paulo)`.
3. Comece em **modo de produção**.
4. Na aba **Regras**, apague tudo, cole o conteúdo de `firestore.rules` e **publique** (depois do passo 4 você volta aqui para colocar o UID).

### 3. Arquivos (Storage)
1. Menu **Storage → Começar**.
2. Local: escolha **`us-central1`, `us-east1` ou `us-west1`**. Só essas regiões têm a cota gratuita do Storage.
3. Na aba **Regras**, cole o conteúdo de `storage.rules` e publique.

### 4. Sua conta de administrador
1. Menu **Authentication → Começar → E-mail/senha → Ativar**.
2. Aba **Usuários → Adicionar usuário**: coloque seu e-mail e uma senha forte.
3. Copie o **UID** que aparece na lista (um código tipo `aB3dE...`).
4. Volte nas regras do **Firestore** e do **Storage**, troque `COLE_SEU_UID_AQUI` pelo seu UID e publique de novo.
   - Se o papai também quiser acesso, crie outra conta e use: `request.auth.uid in ['UID_1', 'UID_2']`.

### 5. Ligar o site ao Firebase
1. **Configurações do projeto** (engrenagem) → **Seus apps → Web (`</>`)** → registre o app (sem Hosting).
2. Copie os valores do `firebaseConfig` para o `config.js` (apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId).
   - Essas chaves não são senha: elas podem ficar no código público. Quem protege os recados são as regras do passo 4.

### 6. Publicar no GitHub Pages
1. Crie um repositório no GitHub (ex.: `recados-lorenzo`) e envie todos os arquivos desta pasta (**Add file → Upload files**).
2. **Settings → Pages → Branch: `main` / pasta `/ (root)` → Save**.
3. Em 1 ou 2 minutos o site fica em `https://SEU-USUARIO.github.io/recados-lorenzo/`.
4. No Firebase, em **Authentication → Configurações → Domínios autorizados**, adicione `SEU-USUARIO.github.io` (necessário para o login da página admin).

### 7. Testar antes do chá (importante!)
- Abra o site no seu celular **e** em um celular de outro sistema (iPhone e Android).
- Envie um recado de cada tipo: texto, vídeo, áudio e foto.
- Abra `.../admin.html`, entre com seu e-mail e senha e confira se tudo aparece e toca.
- Teste com o 4G desligado, só no Wi-Fi do local, se possível.

### 8. Imprimir as plaquinhas
Abra `https://SEU-USUARIO.github.io/recados-lorenzo/placa.html`, confira o endereço e toque em **Imprimir**.

---

## Se for menina
No `config.js`, troque `bebe: "Lorenzo"` pelo nome e `artigo: "o"` por `artigo: "a"`. Se quiser, troque também `pequeno: "pequeno(a)"` por `"pequena"` ou `"pequeno"`. O site inteiro se ajusta.

## Depois do chá
- Na página admin, **Baixar textos (.txt)** gera um arquivo com todos os recados e os links dos vídeos, áudios e fotos.
- Para baixar todos os arquivos de uma vez (opcional, com o Google Cloud CLI instalado):
  `gcloud storage cp -r gs://SEU-BUCKET/recados ./recados`
- Guarde uma cópia no seu computador ou HD externo: é a cápsula do tempo do bebê.

## Detalhes técnicos
- HTML, CSS e JavaScript puro, sem nada para instalar ou compilar.
- Vídeo e áudio são gravados no próprio navegador (MediaRecorder), param sozinhos em 90 s e podem ser regravados. Se o navegador não suportar, aparece a opção de usar a câmera do celular.
- Fotos são reduzidas para no máximo 1600 px antes do envio, para subir rápido.
- A câmera e o microfone só funcionam em `https` (o GitHub Pages já usa).
