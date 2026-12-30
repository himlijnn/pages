import PrimerRoot from './PrimerRoot';
import UnlocksGenerator from './arcaea-data/UnlocksGenerator';

export default function ArcaeaUnlocksTool() {
    return (
        <PrimerRoot>
            <div className="arcdata-tool">
                <UnlocksGenerator />
            </div>
        </PrimerRoot>
    );
}
