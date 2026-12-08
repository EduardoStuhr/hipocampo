## Tempo de quadro e carregamento

| Revisão | Perfil | Visita | N | FPS em movimento | p50 ms | p95 ms | p99 ms | Quadros >50 ms | Primeiro quadro ms | Barra 100% ms |
|---|---|---|---|---|---|---|---|---|---|---|
| 07/12 | toque | fria | 5 | 32,1 | 16,7 | 51,7 | 246,7 | 2,0 | 2202,2 | 1757,0 |
| 07/12 | toque | repetida | 5 | 35,3 | 16,7 | 50,0 | 180,1 | 1,0 | 2132,6 | 1696,5 |
| 07/12 | desktop | fria | 5 | 29,5 | 16,7 | 119,9 | 272,6 | 4,0 | 2105,0 | 1713,1 |
| 07/12 | desktop | repetida | 5 | 26,9 | 16,7 | 136,6 | 225,8 | 4,0 | 2033,6 | 1628,6 |
| main | toque | fria | 5 | 26,9 | 16,7 | 101,6 | 287,2 | 3,0 | 2115,3 | 1693,2 |
| main | toque | repetida | 5 | 31,6 | 16,7 | 77,5 | 239,3 | 2,0 | 2138,4 | 1662,8 |
| main | desktop | fria | 5 | 25,0 | 16,7 | 165,9 | 263,5 | 4,0 | 2060,0 | 1675,9 |
| main | desktop | repetida | 5 | 26,5 | 16,7 | 101,7 | 256,0 | 4,0 | 2046,5 | 1611,4 |
| PR | toque | fria | 5 | 35,3 | 16,7 | 35,1 | 227,5 | 1,0 | 1682,6 | 1683,1 |
| PR | toque | repetida | 5 | 33,3 | 16,7 | 33,4 | 270,0 | 1,0 | 1555,2 | 1555,6 |
| PR | desktop | fria | 5 | 25,7 | 16,7 | 149,2 | 315,2 | 4,0 | 2153,6 | 2154,4 |
| PR | desktop | repetida | 5 | 26,5 | 16,7 | 120,0 | 260,9 | 4,0 | 2096,6 | 2096,9 |
| 07/12 | toque 4× | fria | 5 | 27,7 | 16,8 | 50,1 | 227,6 | 2,0 | 5662,1 | 5249,6 |
| 07/12 | toque 4× | repetida | 5 | 26,1 | 16,7 | 112,5 | 252,1 | 4,0 | 4240,4 | 3688,2 |
| main | toque 4× | fria | 5 | 24,7 | 16,7 | 101,6 | 208,6 | 3,0 | 5832,0 | 5273,0 |
| main | toque 4× | repetida | 5 | 29,5 | 16,7 | 95,9 | 237,6 | 3,0 | 4049,7 | 3563,8 |
| PR | toque 4× | fria | 5 | 28,6 | 16,7 | 75,8 | 173,7 | 2,0 | 5937,4 | 5939,9 |
| PR | toque 4× | repetida | 5 | 27,7 | 16,7 | 50,0 | 286,6 | 1,0 | 3933,0 | 3934,6 |
| main | entrada 6× | fria | 5 | 24,0 | 33,3 | 103,3 | 185,4 | 4,0 | 8775,1 | 8152,7 |
| main | entrada 6× | repetida | 5 | 29,0 | 33,3 | 59,1 | 149,5 | 3,0 | 6332,2 | 5582,4 |
| PR | entrada 6× | fria | 5 | 30,5 | 33,3 | 68,3 | 100,0 | 2,0 | 8451,9 | 8455,5 |
| PR | entrada 6× | repetida | 5 | 30,5 | 33,3 | 50,0 | 132,8 | 1,0 | 5041,8 | 5044,3 |

## Thread principal, transferência e renderização

| Revisão | Perfil | Visita | N | Tarefas longas | Maior tarefa ms | Bloqueio ms | MB | Recursos | Hits locais¹ | Draw calls² | Triângulos² | Renders no percurso | Heap MB³ |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 07/12 | toque | fria | 5 | 4,0 | 458,0 | 542,0 | 3,7 | 157,0 | 0,0 | 110,0 | 25608,0 | 31,0 | 14,3 |
| 07/12 | toque | repetida | 5 | 3,0 | 443,0 | 524,0 | 1,1 | 174,0 | 59,0 | 110,0 | 25608,0 | 31,0 | 14,3 |
| 07/12 | desktop | fria | 5 | 4,0 | 429,0 | 483,0 | 3,7 | 158,0 | 0,0 | 110,0 | 25608,0 | 31,0 | 14,3 |
| 07/12 | desktop | repetida | 5 | 4,0 | 427,0 | 466,0 | 1,1 | 173,0 | 59,0 | 110,0 | 25608,0 | 31,0 | 14,3 |
| main | toque | fria | 5 | 4,0 | 418,0 | 475,0 | 3,6 | 156,0 | 0,0 | 110,0 | 25608,0 | 31,0 | 15,2 |
| main | toque | repetida | 5 | 4,0 | 456,0 | 571,0 | 1,1 | 173,0 | 59,0 | 110,0 | 25608,0 | 31,0 | 15,2 |
| main | desktop | fria | 5 | 4,0 | 390,0 | 478,0 | 3,7 | 158,0 | 0,0 | 110,0 | 25608,0 | 31,0 | 15,2 |
| main | desktop | repetida | 5 | 4,0 | 420,0 | 499,0 | 1,1 | 173,0 | 59,0 | 110,0 | 25608,0 | 31,0 | 15,2 |
| PR | toque | fria | 5 | 3,0 | 395,0 | 446,0 | 3,6 | 156,0 | 1,0 | 80,0 | 25368,0 | 31,0 | 13,4 |
| PR | toque | repetida | 5 | 3,0 | 417,0 | 437,0 | 1,0 | 173,0 | 127,0 | 80,0 | 25368,0 | 31,0 | 13,4 |
| PR | desktop | fria | 5 | 5,0 | 432,0 | 632,0 | 3,7 | 158,0 | 2,0 | 110,0 | 25608,0 | 31,0 | 13,4 |
| PR | desktop | repetida | 5 | 4,0 | 421,0 | 436,0 | 1,0 | 173,0 | 127,0 | 110,0 | 25608,0 | 31,0 | 13,4 |
| 07/12 | toque 4× | fria | 5 | 13,0 | 712,0 | 2639,0 | 3,6 | 156,0 | 0,0 | 110,0 | 25608,0 | 31,0 | 12,7 |
| 07/12 | toque 4× | repetida | 5 | 15,0 | 569,0 | 1863,0 | 1,1 | 167,0 | 59,0 | 110,0 | 25608,0 | 31,0 | 12,7 |
| main | toque 4× | fria | 5 | 13,0 | 765,0 | 2561,0 | 3,6 | 156,0 | 0,0 | 110,0 | 25608,0 | 31,0 | 14,3 |
| main | toque 4× | repetida | 5 | 12,0 | 546,0 | 1788,0 | 1,1 | 167,0 | 59,0 | 110,0 | 25608,0 | 31,0 | 14,3 |
| PR | toque 4× | fria | 5 | 13,0 | 748,0 | 2499,0 | 3,6 | 156,0 | 2,0 | 80,0 | 25368,0 | 31,0 | 14,3 |
| PR | toque 4× | repetida | 5 | 14,0 | 566,0 | 2037,0 | 1,1 | 168,0 | 125,0 | 80,0 | 25368,0 | 31,0 | 14,3 |
| main | entrada 6× | fria | 5 | 22,0 | 1171,0 | 4033,0 | 3,6 | 156,0 | 0,0 | 110,0 | 25608,0 | 31,0 | 15,2 |
| main | entrada 6× | repetida | 5 | 19,0 | 779,0 | 3317,0 | 1,1 | 167,0 | 59,0 | 110,0 | 25608,0 | 31,0 | 15,2 |
| PR | entrada 6× | fria | 5 | 21,0 | 1278,0 | 3819,0 | 3,6 | 156,0 | 2,0 | 80,0 | 25368,0 | 31,0 | 14,3 |
| PR | entrada 6× | repetida | 5 | 18,0 | 583,0 | 2642,0 | 1,0 | 167,0 | 125,0 | 80,0 | 25368,0 | 31,0 | 14,3 |

## WebKit em macOS no mesmo runner

| Revisão | Perfil | Visita | N | FPS em movimento | p50 ms | p95 ms | p99 ms | Quadros >50 ms | Primeiro quadro ms | Barra 100% ms |
|---|---|---|---|---|---|---|---|---|---|---|
| main | toque WebKit | fria | 5 | 59,3 | 17,0 | 20,5 | 21,4 | 0,0 | 1671,0 | 1602,0 |
| main | toque WebKit | repetida | 5 | 58,9 | 17,0 | 24,5 | 29,8 | 0,0 | 1529,0 | 1401,0 |
| main | desktop | fria | 5 | 60,2 | 17,0 | 19,5 | 22,8 | 0,0 | 1604,0 | 1481,0 |
| main | desktop | repetida | 5 | 59,4 | 17,0 | 21,1 | 27,7 | 0,0 | 1415,0 | 1247,0 |
| PR | toque WebKit | fria | 5 | 57,1 | 17,0 | 21,7 | 33,7 | 0,0 | 1174,0 | 1175,0 |
| PR | toque WebKit | repetida | 5 | 60,0 | 17,0 | 22,1 | 27,0 | 0,0 | 978,0 | 979,0 |
| PR | desktop | fria | 5 | 57,8 | 17,0 | 22,5 | 33,1 | 0,0 | 1656,0 | 1657,0 |
| PR | desktop | repetida | 5 | 55,5 | 17,0 | 34,4 | 41,1 | 0,0 | 1558,0 | 1559,0 |

¹ Resource Timing com corpo decodificado e zero bytes transferidos. Para o cache de disco, ver o campo CDP disk e o ensaio com reinício do navegador. Requisições fora da janela de observação ficam de fora. ² Último quadro do percurso. ³ Heap aproximado informado pelo Chromium.

### Sondas de preparação — main

| Operação | Chamadas (mediana) | Soma por visita ms (mediana) | Maior chamada ms (mediana) |
|---|---:|---:|---:|
| compileShader | 32,0 | 0,1 | 0,1 |
| decode-page | 87,0 | 2446,9 | 103,3 |
| linkProgram | 16,0 | 0,1 | 0,1 |
| texImage2D | 8,0 | 0,1 | 0,1 |
| texStorage2D | 45,0 | 0,0 | 0,0 |
| texSubImage2D | 45,0 | 119,7 | 65,4 |

| Intervalo de preparação | Mediana ms |
|---|---:|
| Solicitação e leitura do manifesto | 196,9 |
| Preparação até módulos prontos, incluindo agendamento | 43,2 |
| Criação do renderer | 24,0 |
| Renderer até uploads do exterior | 758,8 |
| Exterior pronto até materiais prontos | 833,6 |
| Materiais prontos até primeiro desenho | 390,1 |

As sondas de API medem o tempo observado pela thread chamadora. Decode pode ocorrer em paralelo. As marcas de módulos incluem tempo de agendamento. Iluminação e uploads podem se sobrepor. As durações dessas fases não devem ser somadas. O tempo físico de execução de shaders na GPU não foi medido.

### Sondas de preparação — candidate

| Operação | Chamadas (mediana) | Soma por visita ms (mediana) | Maior chamada ms (mediana) |
|---|---:|---:|---:|
| compileShader | 32,0 | 0,1 | 0,1 |
| decode-page | 87,0 | 3069,5 | 146,8 |
| linkProgram | 16,0 | 0,0 | 0,0 |
| texImage2D | 8,0 | 0,0 | 0,0 |
| texStorage2D | 45,0 | 0,1 | 0,1 |
| texSubImage2D | 45,0 | 125,9 | 74,4 |

| Intervalo de preparação | Mediana ms |
|---|---:|
| Solicitação e leitura do manifesto | 202,3 |
| Preparação até módulos prontos, incluindo agendamento | 42,5 |
| Criação do renderer | 22,4 |
| Renderer até uploads do exterior | 327,6 |
| Exterior pronto até materiais prontos | 941,1 |
| Materiais prontos até primeiro desenho | 416,3 |
| hipocampo:house-build-interior | 51,1 |
| hipocampo:house-lighting | 104,8 |

As sondas de API medem o tempo observado pela thread chamadora. Decode pode ocorrer em paralelo. As marcas de módulos incluem tempo de agendamento. Iluminação e uploads podem se sobrepor. As durações dessas fases não devem ser somadas. O tempo físico de execução de shaders na GPU não foi medido.

## Intervalos da preparação da casa

Medianas em milissegundos das visitas arquivadas, de `f81d53d` para `53a01e4`. A barra é observada quando chega a 100%. Um valor negativo na última coluna significa que a barra terminou antes do primeiro quadro. A coluna de upload inclui a espera e o trabalho entre as duas marcas.

| Perfil | Visita | N main/PR | Início → quadro | Início → 100% | Renderer → fim do upload exterior | Fim do upload exterior → materiais | Quadro → 100% |
|---|---|---:|---:|---:|---:|---:|---:|
| Chromium toque | fria | 5/5 | 2115,3 → 1682,6 | 1693,2 → 1683,1 | 744,7 → 338,4 | 850,8 → 850,6 | -422,1 → 0,5 |
| Chromium toque | repetida | 5/5 | 2138,4 → 1555,2 | 1662,8 → 1555,6 | 763,1 → 249,8 | 849,8 → 849,5 | -465,1 → 0,4 |
| Chromium desktop | fria | 5/5 | 2060,0 → 2153,6 | 1675,9 → 2154,4 | 774,7 → 765,9 | 832,4 → 850,5 | -401,0 → 0,6 |
| Chromium desktop | repetida | 5/5 | 2046,5 → 2096,6 | 1611,4 → 2096,9 | 747,9 → 762,9 | 802,6 → 816,5 | -430,9 → 0,5 |
| Chromium toque 4× | fria | 5/5 | 5832,0 → 5937,4 | 5273,0 → 5939,9 | 1979,4 → 1686,5 | 2046,9 → 2333,8 | -547,0 → 2,4 |
| Chromium toque 4× | repetida | 5/5 | 4049,7 → 3933,0 | 3563,8 → 3934,6 | 1604,7 → 1159,6 | 1929,6 → 2021,9 | -514,0 → 1,5 |
| Chromium entrada 6× | fria | 5/5 | 8775,1 → 8451,9 | 8152,7 → 8455,5 | 3148,8 → 2641,1 | 2868,3 → 3266,7 | -596,3 → 3,6 |
| Chromium entrada 6× | repetida | 5/5 | 6332,2 → 5041,8 | 5582,4 → 5044,3 | 2469,9 → 1550,0 | 2882,2 → 2559,5 | -666,6 → 3,5 |
| WebKit toque macOS | fria | 5/5 | 1671,0 → 1174,0 | 1602,0 → 1175,0 | 788,0 → 315,0 | 701,0 → 701,0 | -85,0 → 1,0 |
| WebKit toque macOS | repetida | 5/5 | 1529,0 → 978,0 | 1401,0 → 979,0 | 718,0 → 264,0 | 548,0 → 533,0 | -126,0 → 1,0 |
| WebKit desktop macOS | fria | 5/5 | 1604,0 → 1656,0 | 1481,0 → 1657,0 | 698,0 → 734,0 | 693,0 → 751,0 | -100,0 → 1,0 |
| WebKit desktop macOS | repetida | 5/5 | 1415,0 → 1558,0 | 1247,0 → 1559,0 | 679,0 → 691,0 | 497,0 → 565,0 | -86,0 → 1,0 |

## Nova rodada pareada em WebKit Linux

Builds de `f81d53d` e `53a01e4`, no mesmo executor com renderização por software. A ordem foi alternada por atraso (0, 1, 3, 5 e 10 s). São cinco contextos independentes por perfil e revisão, cada um com visita fria e repetida. A tabela mostra mediana da base → PR. A API Long Tasks não está disponível nesse motor. O servidor local RangeHTTPServer e a pilha gráfica Linux diferem do runner macOS, portanto os resultados absolutos dos ambientes não são diretamente comparáveis.

| Perfil | Visita | N main/PR | FPS em movimento | p50 ms | p95 ms | p99 ms | Quadros >50 ms | Início → quadro ms | Início → 100% ms |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| WebKit toque Linux | fria | 5/5 | 20,9 → 21,2 | 42,0 → 46,5 | 69,9 → 68,2 | 99,3 → 70,7 | 6,0 → 10,0 | 2352,0 → 2237,0 | 2211,0 → 2238,0 |
| WebKit toque Linux | repetida | 5/5 | 18,8 → 21,4 | 48,0 → 45,5 | 84,5 → 65,3 | 102,5 → 80,5 | 9,0 → 8,0 | 1856,0 → 1429,0 | 1767,0 → 1430,0 |
| WebKit desktop Linux | fria | 5/5 | 22,9 → 22,0 | 36,5 → 42,0 | 73,8 → 68,6 | 115,0 → 100,7 | 5,0 → 6,0 | 1913,0 → 1964,0 | 1797,0 → 1965,0 |
| WebKit desktop Linux | repetida | 5/5 | 22,5 → 21,6 | 40,0 → 41,5 | 70,1 → 64,8 | 110,0 → 102,8 | 6,0 → 7,0 | 1470,0 → 1608,0 | 1408,0 → 1609,0 |
