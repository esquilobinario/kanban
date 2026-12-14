const CHAVE = 'kanbanEstadoOperacional';
const sequenciaVisualTarefas = ['afazer', 'andamento', 'concluidas'];
const nomesPrioridade = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta'
};

let tarefas = carregarTarefas();
let idEmEdicao = null;
let grafico = null;

const form = document.getElementById('formTarefa');
const campoTitulo = document.getElementById('titulo');
const campoDescricao = document.getElementById('descricao');
const campoPrioridade = document.getElementById('prioridade');
const campoPrazo = document.getElementById('prazo');
const btnSalvar = document.getElementById('btnSalvar');
const btnCancelar = document.getElementById('btnCancelar');
const tituloFormulario = document.getElementById('tituloFormulario');

function carregarTarefas() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE)) || [];
  } catch (erro) {
    return [];
  }
}

function salvarTarefas() {
  localStorage.setItem(CHAVE, JSON.stringify(tarefas));
}

function formatarData(data) {
  return data.split('-').reverse().join('/');
}

function escaparHTML(texto) {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

function buscarTarefa(id) {
  for (let i = 0; i < tarefas.length; i++) {
    if (tarefas[i].id === id) {
      return tarefas[i];
    }
  }
  return null;
}

form.addEventListener('submit', function(evento) {
  evento.preventDefault();

  const titulo = campoTitulo.value.trim();
  const descricao = campoDescricao.value.trim();
  const prioridade = campoPrioridade.value;
  const prazo = campoPrazo.value;

  if (!titulo || !descricao || !prioridade || !prazo) {
    alert('Preencha todos os campos!');
    return;
  }

  if (idEmEdicao === null) {
    const registroTarefaKanban = {
      id: Date.now().toString(),
      titulo: titulo,
      descricao: descricao,
      prioridade: prioridade,
      prazo: prazo,
      situacao: 'afazer'
    };

    tarefas.push(registroTarefaKanban);
  } else {
    const tarefa = buscarTarefa(idEmEdicao);

    tarefa.titulo = titulo;
    tarefa.descricao = descricao;
    tarefa.prioridade = prioridade;
    tarefa.prazo = prazo;
  }

  salvarTarefas();
  limparFormulario();
  sincronizarEstadoQuadro();
});

function editarTarefa(id) {
  const tarefa = buscarTarefa(id);

  campoTitulo.value = tarefa.titulo;
  campoDescricao.value = tarefa.descricao;
  campoPrioridade.value = tarefa.prioridade;
  campoPrazo.value = tarefa.prazo;

  idEmEdicao = id;
  tituloFormulario.textContent = 'Editar tarefa';
  btnSalvar.textContent = 'Salvar alterações';
  btnCancelar.classList.remove('oculto');

  window.scrollTo(0, 0);
  campoTitulo.focus();
}

function limparFormulario() {
  form.reset();
  idEmEdicao = null;
  tituloFormulario.textContent = 'Nova tarefa';
  btnSalvar.textContent = 'Cadastrar';
  btnCancelar.classList.add('oculto');
}

btnCancelar.addEventListener('click', limparFormulario);

function excluirTarefa(id) {
  // Confirmação da remoção definitiva da atividade
  if (confirm('Deseja realmente excluir esta tarefa?')) {
    const restantes = [];
    for (let i = 0; i < tarefas.length; i++) {
      if (tarefas[i].id !== id) {
        restantes.push(tarefas[i]);
      }
    }
    tarefas = restantes;

    if (idEmEdicao === id) {
      limparFormulario();
    }

    salvarTarefas();
    sincronizarEstadoQuadro();
  }
}

function moverTarefa(id, direcao) {
  const tarefa = buscarTarefa(id);
  const posicao = sequenciaVisualTarefas.indexOf(tarefa.situacao);
  const novaPosicao = posicao + direcao;

  if (novaPosicao >= 0 && novaPosicao < sequenciaVisualTarefas.length) {
    tarefa.situacao = sequenciaVisualTarefas[novaPosicao];

    // Consolidação do estado visual das atividades
    salvarTarefas();
    sincronizarEstadoQuadro();
  }
}

function criarCartao(tarefa) {
  const posicao = sequenciaVisualTarefas.indexOf(tarefa.situacao);
  let botoes = '';

  if (posicao > 0) {
    botoes += `<button class="btn-mover" onclick="moverTarefa('${tarefa.id}', -1)">← Voltar</button>`;
  }

  if (posicao < sequenciaVisualTarefas.length - 1) {
    botoes += `<button class="btn-mover" onclick="moverTarefa('${tarefa.id}', 1)">Avançar →</button>`;
  }

  botoes += `<button class="btn-editar" onclick="editarTarefa('${tarefa.id}')">Editar</button>`;
  botoes += `<button class="btn-excluir" onclick="excluirTarefa('${tarefa.id}')">Excluir</button>`;

  return `
    <div class="cartao prioridade-${tarefa.prioridade}">
      <h3>${escaparHTML(tarefa.titulo)}</h3>
      <p>${escaparHTML(tarefa.descricao)}</p>
      <div class="info">
        <span class="selo selo-${tarefa.prioridade}">${nomesPrioridade[tarefa.prioridade]}</span>
        <span>Prazo: ${formatarData(tarefa.prazo)}</span>
      </div>
      <div class="acoes">${botoes}</div>
    </div>
  `;
}

function sincronizarEstadoQuadro() {
  for (let i = 0; i < sequenciaVisualTarefas.length; i++) {
    const lista = document.getElementById(`lista-${sequenciaVisualTarefas[i]}`);
    let html = '';

    for (let j = 0; j < tarefas.length; j++) {
      if (tarefas[j].situacao === sequenciaVisualTarefas[i]) {
        html += criarCartao(tarefas[j]);
      }
    }

    lista.innerHTML = html;
  }

  const quantitativoSituacoes = calcularIndicadores();
  atualizarDistribuicaoKanban(quantitativoSituacoes);
}

function calcularIndicadores() {
  const quantitativoSituacoes = {
    afazer: 0,
    andamento: 0,
    concluidas: 0
  };

  for (let i = 0; i < tarefas.length; i++) {
    quantitativoSituacoes[tarefas[i].situacao]++;
  }

  document.getElementById('qtd-afazer').textContent = quantitativoSituacoes.afazer;
  document.getElementById('qtd-andamento').textContent = quantitativoSituacoes.andamento;
  document.getElementById('qtd-concluidas').textContent = quantitativoSituacoes.concluidas;

  return quantitativoSituacoes;
}

function atualizarDistribuicaoKanban(quantitativoSituacoes) {
  const valores = [
    quantitativoSituacoes.afazer,
    quantitativoSituacoes.andamento,
    quantitativoSituacoes.concluidas
  ];

  const total = valores[0] + valores[1] + valores[2];
  const semTarefas = document.getElementById('semTarefas');
  const caixaGrafico = document.getElementById('caixaGrafico');
  const canvasGrafico = document.getElementById('graficoKanban');

  if (total > 0) {
    semTarefas.classList.add('oculto');
    caixaGrafico.classList.remove('oculto');
  } else {
    semTarefas.classList.remove('oculto');
    caixaGrafico.classList.add('oculto');
  }

  if (grafico === null) {
    grafico = new Chart(canvasGrafico, {
      type: 'pie',
      data: {
        labels: ['A fazer', 'Em andamento', 'Concluídas'],
        datasets: [{
          data: valores,
          backgroundColor: ['#86efac', '#22c55e', '#14532d'],
          borderColor: '#fff',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        animation: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font: { family: 'Poppins' },
              padding: 15
            }
          }
        }
      }
    });
  } else {
    grafico.data.datasets[0].data = valores;
    grafico.update();
  }
}

sincronizarEstadoQuadro();