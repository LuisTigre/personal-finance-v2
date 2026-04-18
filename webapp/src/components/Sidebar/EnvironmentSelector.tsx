import { useEnvironment, type EnvironmentType } from '../../contexts/EnvironmentContext';

export default function EnvironmentSelector() {
  const { currentEnvironment, setEnvironment } = useEnvironment();

  const environments: { id: EnvironmentType; label: string; icon: string }[] = [
    { id: 'PERSONAL', label: 'Personal', icon: 'person' },
    { id: 'PROFESSIONAL', label: 'Work', icon: 'business_center' },
    { id: 'SHARED', label: 'Shared', icon: 'group' },
  ];

  return (
    <div className="px-3 mb-6">
      <div className="bg-white/[0.03] border border-white/10 rounded-xl p-1 flex items-center shadow-inner">
        {environments.map((env) => {
          const isActive = currentEnvironment === env.id;
          return (
            <button
              key={env.id}
              onClick={() => setEnvironment(env.id)}
              className={`
                flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg transition-all duration-300
                ${isActive 
                  ? 'bg-[#5b96f1] text-black font-extrabold shadow-[0_4px_12px_rgba(91,150,241,0.3)]' 
                  : 'text-[#8a94a6] hover:text-white hover:bg-white/[0.05]'
                }
              `}
            >
              <span className={`material-symbols-outlined text-[16px] ${isActive ? 'text-black' : 'text-[#4e617d]'}`}>
                {env.icon}
              </span>
              <span className="text-[11px] uppercase tracking-wider">{env.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
