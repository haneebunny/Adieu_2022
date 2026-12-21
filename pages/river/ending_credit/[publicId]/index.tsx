import { GetServerSideProps } from "next";
import EndingSwitch from "../../../../src/features/radio/EndingSwitch";
import SiteMeta, { META } from "../../../../src/features/meta/SiteMeta";

export const getServerSideProps: GetServerSideProps = async (context) => {
  const { publicId } = context.params!;

  return {
    props: {
      publicId,
    },
  };
};

export default function EndingPage({ publicId }: { publicId: string }) {
  return (
    <>
      <SiteMeta {...META.radio} path={`/river/ending_credit/${encodeURIComponent(publicId)}`} />
      <EndingSwitch publicId={publicId} />
    </>
  );
}
