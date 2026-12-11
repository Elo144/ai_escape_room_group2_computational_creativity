
import React from "react";

export default function Wincelebration() {
  const confetti = Array.from({ length: 60 });

  return (
    <div className="win-celebration">
      <style>{`
        .win-celebration {
          position: fixed;
          inset: 0;
          z-index: 9999;
          display: flex;
          justify-content: center;
          align-items: center;
          overflow: hidden;
          pointer-events: none;
        }

        .win-badge {
          position: relative;
          z-index: 2;
          padding: 30px 45px;
          border: 4px solid white;
          border-radius: 25px;
          text-align: center;
          background: linear-gradient(
            135deg, #ffcf33, #ff7b00, #ff368b
          );
          box-shadow: 0 0 35px #ffcf33;
          animation: winPop 0.7s ease-out;
        }

        .win-badge h1 {
          margin: 8px 0;
          color: white;
          font-size: 48px;
          font-weight: 1000;
          text-shadow: 3px 4px 0 #c94c00;
        }

        .win-badge p {
          color: white;
          font-weight: bold;
          font-size: 17px;
        }

        .win-trophy {
          font-size: 55px;
          animation: trophyBounce 0.6s infinite alternate;
        }

        .win-confetti {
          position: absolute;
          top: -20px;
          width: 10px;
          height: 15px;
          animation: confettiFall linear infinite;
        }

        @keyframes confettiFall {
          to {
            transform: translateY(110vh) rotate(720deg);
            opacity: 0;
          }
        }

        @keyframes winPop {
          0% { transform: scale(0); }
          70% { transform: scale(1.15); }
          100% { transform: scale(1); }
        }

        @keyframes trophyBounce {
          to { transform: translateY(-12px); }
        }

        @media (prefers-reduced-motion: reduce) {
          .win-confetti, .win-trophy, .win-badge {
            animation: none;
          }
        }
      `}</style>

      {confetti.map((_, i) => (
        <span
          key={i}
          className="win-confetti"
          style={{
            left: `${(i * 37) % 100}%`,
            backgroundColor: [
              "#ffeb3b",
              "#ff4081",
              "#00e5ff",
              "#76ff03",
              "#b388ff",
              "#ffffff"
            ][i % 6],
            animationDuration: `${2 + (i % 4)}s`,
            animationDelay: `${(i % 10) * 0.2}s`
          }}
        />
      ))}

      <div className="win-badge">
        <div className="win-trophy">🏆</div>
        <h1>YOU WIN!</h1>
        <p>🎉 AMAZING! PARTY VICTORY! 🎉</p>
      </div>
    </div>
  );
}
