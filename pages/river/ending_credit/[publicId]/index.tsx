import { GetServerSideProps } from "next";
import EndingSwitch from "../../../../src/features/radio/EndingSwitch";

export const getServerSideProps: GetServerSideProps = async (context) => {
  const { publicId } = context.params!;

  return {
    props: {
      publicId,
    },
  };
};

export default function EndingPage({ publicId }: { publicId: string }) {
  return <EndingSwitch publicId={publicId} />;
}
