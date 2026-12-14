# Grimorium

Organizador de campanhas de RPG de mesa com fichas personalizáveis e rolagem de dados. Cada mesa pode definir as características dos personagens e reunir sessões, pistas e anotações em uma campanha.

## Como experimentar

Abra `index.html` em um navegador moderno. Na tela **Campanhas**, cadastre uma mesa. Em **Minhas Fichas**, escolha **Nova Ficha**, informe o nome do personagem e selecione a campanha.

## Sistemas e fórmulas

1. Em **Sistemas**, crie ou edite um modelo. Cadastre Força com a sigla FOR e o valor inicial 12.
2. Adicione Atletismo com base 2, selecione Força e escreva `BASE + ATR`. O resultado será 14. Sem fórmula, a perícia usa apenas a base.
3. Para Vida, use `10 + FOR * 2` no máximo. O personagem pode ter, por exemplo, 8 de 34 pontos. Nesse campo, `BASE` representa o máximo fixo.
4. Adicione um cálculo chamado Defesa com `10 + piso(([Atletismo] - 10) / 2)`. Clique em **Testar fórmulas** para conferir o resultado 12. Salve o sistema.
5. Em **Campanhas**, selecione o sistema da biblioteca. Em **Minhas Fichas**, escolha a campanha e **Usar sistema da campanha** ou selecione diretamente um sistema. Fichas antigas continuam livres até você escolher um vínculo.

Os cálculos aceitam siglas, nomes entre colchetes, parênteses, soma, subtração, multiplicação, divisão, `piso`, `teto`, `arred` e `abs`. As referências por nome precisam ser atualizadas se o nome mudar. Não use referências circulares.

Os valores individuais são salvos por personagem e por sistema. As regras da biblioteca são recalculadas ao abrir a ficha. Sem o modelo local, a ficha usa a cópia da última gravação. Ao vincular uma ficha livre, os atributos numéricos de mesmo nome na seção Atributos são copiados uma vez. Os campos livres continuam separados. No rolador, escolha o valor calculado sem somar novamente um atributo já incluído na fórmula.

## Fichas e dados

- Comece com uma ficha em branco ou adicione os campos de fantasia clássica.
- Crie seções como **Atributos**, **Inventário** ou **Rituais**. Cada campo tem nome e valor editáveis. Os modificadores são manuais.
- Para um teste avulso, abra uma ficha e escolha **Rolar dados**. Digite a expressão e clique em **Rolar**.
- Para associar uma rolagem a uma característica, escreva `2d6 + 3` como valor de **Cura**. Clique em **Rolar** ao lado de Cura para abrir a expressão e confirme em **Rolar** na janela.
- Em **Somar à rolagem**, escolha um ou mais campos numéricos da ficha. Cada campo entra uma vez, com o sinal do valor cadastrado. Use o × para retirar uma seleção. Confira a soma antes de rolar, pois um bônus já incluído na expressão ou no valor de uma perícia também será contado se você o selecionar separadamente.
- O rolador aceita `d20`, `3d6` e `1d8 - 2`, com até 100 dados de 2 a 1000 faces por rolagem. Uma rolagem não altera os valores da ficha.

- O d2 gira como uma moeda. Os dados d4, d6, d8, d10, d12 e d20 têm modelos próprios. Outros dados usam o formato mais próximo, com preferência pelo maior em caso de empate. Acima de 20 faces, o d20 exibe o valor real do sorteio. Por exemplo, um d100 pode mostrar 87.
- A animação mostra até quatro dados por vez. O resultado lista todos os valores. A preferência de movimento reduzido do dispositivo desativa a animação.
- Em **Rolar dados**, abra **Histórico de rolagens** para consultar os últimos 100 testes do personagem, do mais recente ao mais antigo. O navegador salva o sorteio mesmo se você fechar a janela durante a animação.
- **Limpar histórico** pede confirmação e afeta apenas a ficha aberta. Os históricos ficam no navegador, fora do JSON das fichas. Excluir a ficha remove seu histórico. Importar uma lista substitui as fichas e pede confirmação antes de apagar os históricos existentes.

## Organização do projeto

| Arquivo | Responsabilidade |
| --- | --- |
| `index.html` e `detalhe.html` | Painel principal, formulários e visualização completa do personagem |
| `app.js` | Criação, edição, busca, importação e exportação das fichas |
| `campaigns.js` | Campanhas, sessões e notas vinculadas à mesa |
| `dice.js` | Interpretação das expressões, sorteio dos dados e apresentação dos resultados |
| `style.css` e `campaigns.css` | Tema visual e estilos responsivos |

O projeto usa HTML, CSS, JavaScript e Bootstrap. Fichas, campanhas, sessões e notas ficam no armazenamento local do navegador. As rolagens são individuais, com resultado exibido na janela da ficha. O repositório contém o código do site. Os registros criados durante as partidas ficam no dispositivo do jogador.

## Histórico de desenvolvimento

- **Base do organizador** — cadastro de campanhas, diário de sessões e notas vinculadas à mesa.
- **Editor de fichas** — correção da janela de criação, campos e seções livres, leitura de fichas antigas e visualização completa.
- **Rolagem de dados** — testes avulsos e rolagens diretamente nos campos, com detalhamento dos dados e suporte a bônus e penalidades.
