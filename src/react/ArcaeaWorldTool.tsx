import PrimerRoot from './PrimerRoot';
import WorldMapGenerator from './arcaea-data/WorldMapGenerator';

export default function ArcaeaWorldTool() {
    return (
        <PrimerRoot>
            <div className="arcdata-tool">
                <WorldMapGenerator />
            </div>
        </PrimerRoot>
    );
}
