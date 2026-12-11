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
