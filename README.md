# CEP do Tete

[Consultar CEP ou endereço](https://estevandias.github.io/cepdotete/)

Encontre um endereço pelo CEP ou descubra os CEPs de uma rua em qualquer estado brasileiro.

## Como usar

- **Por CEP** aceita os oito números com ou sem hífen, inclusive ao colar. Para testar, use `01001-000` e pressione Enter ou selecione **Buscar**.
- **Por endereço** permite escolher a UF e pesquisar por cidade e via. Digite pelo menos três caracteres em cada campo de texto. Quando houver vários CEPs, confira o bairro e o trecho.
- **Resultado** permite copiar o CEP ou o endereço com os acentos e abrir a busca no Google Maps. Alguns CEPs são gerais e não especificam logradouro.
- **Histórico** mostra até dez endereços abertos nesta aba. Use **Limpar histórico** para apagar a lista.

## Dados e privacidade

O navegador consulta o [ViaCEP](https://viacep.com.br/). Para buscas por CEP, se o serviço falhar, o navegador tenta a [BrasilAPI](https://brasilapi.com.br/). As buscas por rua trazem até 50 resultados do ViaCEP. O site usa `sessionStorage` quando disponível. O endereço só é enviado ao Google Maps ao abrir o link do mapa.

## Desenvolvimento

O site usa HTML, CSS e JavaScript sem compilação. Execute `python3 -m http.server 8000 --bind 127.0.0.1` na raiz e abra `http://127.0.0.1:8000/`. As consultas dependem de internet.

A fonte DM Sans é servida localmente sob a [SIL Open Font License](assets/OFL.txt).

[Todos os projetos públicos](https://github.com/estevandias/estevandias.github.io#projetos) · [CNPJ do Tete](https://github.com/estevandias/cnpjdotete#readme)
