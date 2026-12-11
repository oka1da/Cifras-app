# Alterações (v175)

## Calibração da linha do tempo de rolagem
- Normalização automática pela duração real da música (`song.duration` válida entre 30s e 1800s): `scale = (duracaoReal - INTRO_OUTRO_SEC) / totalSeconds` aplicado em todos os `tStart`/`tEnd` para a última linha chegar ao foco no fim real da faixa.
- Aviso automático no overlay `?debug=scroll` quando `scale` sai da faixa `0,7–1,4`, sugerindo dobrar ou dividir o BPM por 2.
- Pesos padrão recalibrados como constantes no topo: `BEATS_PER_CHORD = beatsPerBar`, letra `max(4, palavras × 1.1)` (`LYRIC_MIN_BEATS = 4`, `LYRIC_BEATS_PER_WORD = 1.1`) e `GAP_BEATS = 2`.
- Reconhecimento de repetições `"(2x)"`, `"x2"`, `"bis"` e `"repete"` multiplicando os beats da unidade.
- Offset de foco configurável (`FOCUS_RATIO = 0.44`, com `setScrollFocusRatio`) e ajuste fino de avanço/atraso em segundos por música (`song.scrollLeadSec`, padrão `0`, com `setSongScrollLeadSec`).
- Overlay `?debug=scroll` enriquecido com `scale`, total calculado, duração real, BPM/`bpmSource` e alerta de divergência.

---

# Alterações (v174)

## Rolagem automática por linha do tempo (BPM real)
- Novo motor de rolagem **Seguir BPM** baseado em linha do tempo por unidade (linha de acordes + letra logo abaixo, incluindo quebras de linha de `wrapPairedLines`, e intervalos `gap`), mantendo a letra atual centralizada no ponto de foco (~44% da altura da tela).
- Loop em relógio real (`performance.now()` sem limite de 50ms): frames lentos não atrasam a posição da letra, e pausar/retomar preserva o ponto exato.
- Recálculo automático sem saltos (`rebuildScrollTimelinePreservingProgress`) ao alterar BPM/compasso, tamanho da fonte/zoom, tom, capo, simplificação, visibilidade de seções/acordes/cabeçalho, ao sair/salvar da edição direta e ao redimensionar ou girar a tela (`ResizeObserver` + `orientationchange`).
- Rolagem manual durante a reprodução pausa o seguimento por ~1,5s e retoma a partir da nova linha via mapeamento inverso `scrollTop → tempo`.
- Novo controle de multiplicador de ritmo (`0,80×` a `1,20×`, salvo por música em `song.scrollTempoMult`) no modo **Seguir BPM**, mantendo **Manual (%)** e **Inteligente** (microfone) intactos.
- Rastreamento de origem do BPM (`song.bpmSource`: `cifra`, `deezer`, `manual`, `estimated`): cifras sem BPM real exibem `~BPM`, permitem ajustar o multiplicador e nunca são salvas como BPM real.
- Remoção do degrau de 70/145 BPM, dos fatores empíricos de duração (`0.85/0.91`) e do multiplicador 3× em gaps.
- Ajuste do `padding-bottom` do leitor (`56vh`) para a última linha alcançar o ponto de foco com precisão.
- Overlay de depuração opcional via `?debug=scroll`.

---

# Alterações (v52)

## Precisão
- Letras como "E eu", "Em casa", "A gente" não são mais confundidas com acordes (antes eram transpostas, e o botão Salvar gravava isso).
- Acordes com parênteses (Am7(9), D7(b9), Dm7(b5), E7(#9)) agora são reconhecidos; antes a linha inteira deixava de ser transposta.
- Tons bemol com capo 0 mostram Bb, Eb, Ab (antes A#, D#, G#). +½/−½ usa a grafia usual (A → Bb).
- Detecção de tom pela harmonia (campo harmônico + primeiro/último acorde), em vez de só o primeiro acorde.
- Trocar acorde em linha longa que quebra no celular agora altera o acorde certo.
- Diagramas: corrigidos C9, D9, Dadd9, G9, A9, Aadd9 (estavam com notas erradas); adicionado Gadd9/Asus2/E9/Eadd9.
- Diagrama avisa quando a forma é aproximada (ex.: Cm9 → Cm) ou quando o baixo da inversão não está representado.
- Inversões com forma exata (G/B, C/E, D/F#) não misturam mais com formas sem o baixo.
- Servidor remove caracteres invisíveis (zero-width) ao importar cifras online.

## Ferramentas novas
- 💡 Capo inteligente: sugere a casa do capo com mais acordes abertos (sem pestana).
- Tela fica acesa enquanto a cifra está aberta (Wake Lock).
- Velocidade da rolagem proporcional ao tamanho da fonte.

## Layout
- Acordes em negrito e com mais espaço entre cada par acorde/letra; seções com respiro.
- Botões maiores em telas de toque (40px) sem aumentar demais a barra de controles.
