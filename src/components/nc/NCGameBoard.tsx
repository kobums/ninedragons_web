import type { NCGameState, TeamColor } from '../../types/numberchange';
import './NCGameBoard.css';

interface NCGameBoardProps {
  gameState: NCGameState;
  onSelectBlock: (blockIndex: number) => void;
  onSubmit: (useHidden: boolean) => void;
  canSubmit: boolean;
  getSelectedBlocks: () => { block1: number; block2: number } | null;
  onDismissHiddenNotification: () => void;
  onSelectHiddenBlock: (choice: number) => void;
  onConfirmHiddenSelection: () => void;
}

export function NCGameBoard({
  gameState,
  onSelectBlock,
  onSubmit,
  canSubmit,
  getSelectedBlocks,
  onDismissHiddenNotification,
  onSelectHiddenBlock,
  onConfirmHiddenSelection,
}: NCGameBoardProps) {
  const getTeamColorClass = (team: TeamColor | '') => {
    if (!team) return '';
    return team === 'team1' ? 'team1-color' : 'team2-color';
  };

  const isBlockSelected = (blockIndex: number): 1 | 2 | null => {
    if (gameState.selectedBlock1Index === blockIndex) return 1;
    if (gameState.selectedBlock2Index === blockIndex) return 2;
    return null;
  };

  const selectedBlocks = getSelectedBlocks();
  const team1Name = gameState.team1Name || '블루';
  const team2Name = gameState.team2Name || '레드';

  const handleSubmit = (useHidden: boolean) => {
    if (canSubmit) {
      onSubmit(useHidden);
    }
  };

  return (
    <div className="nc-game-board">
      {/* 히든 찬스 사용 알림 */}
      {gameState.opponentUsedHiddenNotification && (
        <div className="nc-hidden-notification-overlay" onClick={onDismissHiddenNotification}>
          <div className="nc-hidden-notification" onClick={(e) => e.stopPropagation()}>
            <h2>상대가 히든 찬스를 사용했습니다</h2>
            <p>상대 블록을 보지 않고 받아올 블록을 고릅니다</p>
            <button className="nc-confirm-button" onClick={onDismissHiddenNotification}>
              확인
            </button>
          </div>
        </div>
      )}

      {/* 히든 블록 선택 UI */}
      {gameState.showHiddenBlockSelection && (
        <div className="nc-hidden-notification-overlay">
          <div className="nc-hidden-notification" onClick={(e) => e.stopPropagation()}>
            <h2>블록 선택</h2>
            <p>상대 블록 중 하나를 고르세요</p>
            <div className="nc-hidden-block-choices">
              <button
                className={`nc-hidden-choice ${gameState.selectedBlockChoice === 1 ? 'selected' : ''}`}
                onClick={() => onSelectHiddenBlock(1)}
              >
                블록 1
              </button>
              <button
                className={`nc-hidden-choice ${gameState.selectedBlockChoice === 2 ? 'selected' : ''}`}
                onClick={() => onSelectHiddenBlock(2)}
              >
                블록 2
              </button>
            </div>
            <button
              className="nc-confirm-button"
              onClick={onConfirmHiddenSelection}
              disabled={gameState.selectedBlockChoice === null}
            >
              확인
            </button>
          </div>
        </div>
      )}


      <div className="nc-game-container">
        {/* 라운드 + 안내 */}
        <div className="nc-game-header">
          <h2 className="nc-round-title">라운드 {gameState.currentRound}/12</h2>
          <p className="nc-turn-indicator">블록을 선택하세요</p>
        </div>

        {/* 점수 */}
        <div className="nc-score-board">
          <div className="nc-team-score">
            <span className="nc-team-label team1-color">
              {team1Name}
              {gameState.yourTeam === 'team1' && ' (나)'}
            </span>
            <span className="nc-score">{gameState.team1Score}점</span>
          </div>
          <div className="nc-team-score">
            <span className="nc-team-label team2-color">
              {team2Name}
              {gameState.yourTeam === 'team2' && ' (나)'}
            </span>
            <span className="nc-score">{gameState.team2Score}점</span>
          </div>
        </div>

        {/* 사용 가능한 블록 */}
        <div className="nc-blocks-section">
          <h3>내 블록</h3>
          <div className="nc-blocks-grid">
            {gameState.availableBlocks.map((block, index) => {
              const selectionPosition = isBlockSelected(index);
              return (
                <button
                  key={`${block}-${index}`}
                  className={`nc-block ${selectionPosition ? `selected-${selectionPosition}` : ''}`}
                  onClick={() => onSelectBlock(index)}
                >
                  <span className="nc-block-number">{block}</span>
                  {selectionPosition && (
                    <span className="nc-selection-badge">{selectionPosition}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 선택된 블록 합계 */}
        {selectedBlocks && (
          <p className="nc-selected-sum">
            {selectedBlocks.block1} + {selectedBlocks.block2} ={' '}
            <strong>{selectedBlocks.block1 + selectedBlocks.block2}</strong>
          </p>
        )}

        {/* 제출 버튼 */}
        <div className="nc-submit-section">
          <button
            className="nc-submit-button normal"
            onClick={() => handleSubmit(false)}
            disabled={!canSubmit}
          >
            제출
          </button>
          {!gameState.hasUsedHidden && (
            <button
              className="nc-submit-button hidden"
              onClick={() => handleSubmit(true)}
              disabled={!canSubmit}
            >
              히든으로 제출
            </button>
          )}
        </div>

        {/* 히든 찬스 상태 */}
        <div className="nc-hidden-status">
          <span>내 히든 찬스 {gameState.hasUsedHidden ? '사용함' : '남음'}</span>
          <span>상대 히든 찬스 {gameState.opponentHasUsedHidden ? '사용함' : '남음'}</span>
        </div>

        {/* 지난 라운드 */}
        {gameState.roundHistory.length > 0 && (
          <div className="nc-history">
            <h3>지난 라운드</h3>
            <div className="nc-history-list">
              {gameState.roundHistory.slice().reverse().map((round) => (
                <div key={round.round} className="nc-history-item">
                  <div className="nc-history-round">R{round.round}</div>
                  <div className="nc-history-blocks">
                    <div className="nc-history-team">
                      <span className="nc-history-name team1-color">{team1Name}</span>
                      {round.team1Hidden && gameState.yourTeam !== 'team1' ? (
                        <span className="nc-history-sum">비공개</span>
                      ) : (
                        <span className="nc-history-sum">
                          {round.team1Block1} + {round.team1Block2} = {round.team1Total}
                        </span>
                      )}
                      {round.team1Hidden && <span className="ui-tag">히든</span>}
                    </div>
                    <div className="nc-history-team">
                      <span className="nc-history-name team2-color">{team2Name}</span>
                      {round.team2Hidden && gameState.yourTeam !== 'team2' ? (
                        <span className="nc-history-sum">비공개</span>
                      ) : (
                        <span className="nc-history-sum">
                          {round.team2Block1} + {round.team2Block2} = {round.team2Total}
                        </span>
                      )}
                      {round.team2Hidden && <span className="ui-tag">히든</span>}
                    </div>
                  </div>
                  <div className={`nc-history-winner ${getTeamColorClass(round.winner)}`}>
                    {round.winner ? `${round.winner === 'team1' ? team1Name : team2Name} 승리` : '무승부'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
